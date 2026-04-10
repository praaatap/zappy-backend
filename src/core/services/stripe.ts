import Stripe from "stripe";
import { config } from "../config/environment";
import { db } from "../config/db";
import { subscriptions, users } from "../../db/schema";
import { eq } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { logger } from "../../core/utils/logger";
import { UsageQuotaService } from "./usageQuota";

/**
 * Stripe Billing Service
 * Manages subscriptions and payments
 */
export class StripeService {
  private stripe: Stripe;

  constructor() {
    this.stripe = new Stripe(config.STRIPE_SECRET_KEY || "sk_test_dummy", {
      apiVersion: "2024-06-20" as any,
    });
  }

  /**
   * Create customer in Stripe
   */
  async createCustomer(userId: string, email: string, name?: string): Promise<string> {
    const customer = await this.stripe.customers.create({
      email,
      name: name || undefined,
      metadata: { userId },
    });

    logger.info(`[Stripe] Created customer ${customer.id} for user ${userId}`);
    return customer.id;
  }

  /**
   * Create subscription checkout session
   */
  async createCheckoutSession(
    userId: string,
    plan: "pro" | "enterprise",
    successUrl: string,
    cancelUrl: string
  ): Promise<string> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw new Error("User not found");
    }

    // Get or create Stripe customer
    let customerId = user.id;
    if (!customerId) {
      customerId = await this.createCustomer(userId, user.email, user.name || undefined);
    }

    // Price IDs (should be configured in env or database)
    const priceId =
      plan === "pro" ? "price_pro_monthly" : "price_enterprise_monthly";

    const session = await this.stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: "subscription",
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        userId,
        plan,
      },
    });

    logger.info(`[Stripe] Created checkout session ${session.id} for user ${userId}`);
    return session.url!;
  }

  /**
   * Handle webhook events from Stripe
   */
  async handleWebhookEvent(payload: string, signature: string): Promise<void> {
    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        config.STRIPE_WEBHOOK_SECRET
      );
    } catch (error: any) {
      logger.error("[Stripe] Webhook signature verification failed", {
        error: error.message,
      });
      throw error;
    }

    logger.info(`[Stripe] Received webhook event: ${event.type}`);

    switch (event.type) {
      case "checkout.session.completed":
        await this.handleCheckoutCompleted(event.data.object as any);
        break;
      case "invoice.payment_succeeded":
        await this.handlePaymentSucceeded(event.data.object as any);
        break;
      case "invoice.payment_failed":
        await this.handlePaymentFailed(event.data.object as any);
        break;
      case "customer.subscription.deleted":
        await this.handleSubscriptionDeleted(event.data.object as any);
        break;
      case "customer.subscription.updated":
        await this.handleSubscriptionUpdated(event.data.object as any);
        break;
      default:
        logger.warn(`[Stripe] Unhandled event type: ${event.type}`);
    }
  }

  /**
   * Handle checkout session completed
   */
  private async handleCheckoutCompleted(session: Stripe.Checkout.Session): Promise<void> {
    const { userId, plan } = session.metadata || {};

    if (!userId || !plan) {
      logger.error("[Stripe] Missing metadata in checkout session");
      return;
    }

    const subscriptionId = session.subscription as string;

    // Get subscription details
    const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);

    // Create subscription record
    await db.insert(subscriptions).values({
      id: uuidv4(),
      userId,
      stripeCustomerId: session.customer as string,
      stripeSubscriptionId: subscriptionId,
      plan: plan as "pro" | "enterprise",
      status: "active",
      currentPeriodStart: new Date(subscription.current_period_start * 1000),
      currentPeriodEnd: new Date(subscription.current_period_end * 1000),
    });

    // Update user plan and reset quota
    await UsageQuotaService.upgradePlan(userId, plan as "pro" | "enterprise");

    logger.info(`[Stripe] Subscription activated for user ${userId}: ${plan}`);
  }

  /**
   * Handle payment succeeded (renewal)
   */
  private async handlePaymentSucceeded(invoice: Stripe.Invoice): Promise<void> {
    const subscriptionId = invoice.subscription as string;

    if (!subscriptionId) return;

    const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);

    // Update subscription period
    await db
      .update(subscriptions)
      .set({
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.stripeSubscriptionId, subscriptionId));

    // Reset monthly usage
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.stripeSubscriptionId, subscriptionId))
      .limit(1);

    if (sub) {
      await UsageQuotaService.resetMonthlyUsage(sub.userId);
    }

    logger.info(`[Stripe] Payment succeeded for subscription ${subscriptionId}`);
  }

  /**
   * Handle payment failed
   */
  private async handlePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    const subscriptionId = invoice.subscription as string;

    if (!subscriptionId) return;

    await db
      .update(subscriptions)
      .set({
        status: "past_due",
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.stripeSubscriptionId, subscriptionId));

    logger.warn(`[Stripe] Payment failed for subscription ${subscriptionId}`);
  }

  /**
   * Handle subscription deleted
   */
  private async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
    await db
      .update(subscriptions)
      .set({
        status: "canceled",
        cancelAtPeriodEnd: false,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.stripeSubscriptionId, subscription.id));

    // Downgrade user to free plan
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.stripeSubscriptionId, subscription.id))
      .limit(1);

    if (sub) {
      await UsageQuotaService.upgradePlan(sub.userId, "free");
    }

    logger.info(`[Stripe] Subscription canceled: ${subscription.id}`);
  }

  /**
   * Handle subscription updated
   */
  private async handleSubscriptionUpdated(subscription: Stripe.Subscription): Promise<void> {
    await db
      .update(subscriptions)
      .set({
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.stripeSubscriptionId, subscription.id));

    logger.info(`[Stripe] Subscription updated: ${subscription.id}`);
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(userId: string): Promise<void> {
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .limit(1);

    if (!sub?.stripeSubscriptionId) {
      throw new Error("No active subscription found");
    }

    // Cancel at period end
    await this.stripe.subscriptions.update(sub.stripeSubscriptionId, {
      cancel_at_period_end: true,
    });

    await db
      .update(subscriptions)
      .set({
        cancelAtPeriodEnd: true,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.stripeSubscriptionId, sub.stripeSubscriptionId));

    logger.info(`[Stripe] Subscription marked for cancellation: ${sub.stripeSubscriptionId}`);
  }

  /**
   * Create billing portal session for managing subscription
   */
  async createBillingPortalSession(userId: string, returnUrl: string): Promise<string> {
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .limit(1);

    if (!sub?.stripeCustomerId) {
      throw new Error("No Stripe customer found for user");
    }

    const session = await this.stripe.billingPortal.sessions.create({
      customer: sub.stripeCustomerId,
      return_url: returnUrl,
    });

    return session.url;
  }

  /**
   * Get subscription details
   */
  async getSubscription(userId: string): Promise<any> {
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .limit(1);

    return sub;
  }
}

export const stripeService = new StripeService();

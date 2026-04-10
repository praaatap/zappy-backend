import { db } from "../core/config/db";
import { errorNotifications, zaps, users, integrations } from "../db/schema";
import { eq, and } from "drizzle-orm";
import { logger } from "../core/utils/logger";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import nodemailer from "nodemailer";

/**
 * Error Notification Service
 * Sends notifications when workflows fail
 */
export class ErrorNotificationService {
  /**
   * Send error notification via email, webhook, or Slack
   */
  static async notifyError(params: {
    zapId: string;
    runId: string;
    errorMessage: string;
    notifyVia: "email" | "webhook" | "slack";
    notificationConfig?: {
      email?: string;
      webhookUrl?: string;
    };
  }): Promise<void> {
    const { zapId, runId, errorMessage, notifyVia, notificationConfig } = params;

    try {
      // Log notification
      await db.insert(errorNotifications).values({
        id: uuidv4(),
        zapId,
        runId,
        errorMessage,
        notifiedVia: notifyVia,
      });

      // Get zap owner
      const [zap] = await db
        .select()
        .from(zaps)
        .where(eq(zaps.id, zapId))
        .limit(1);

      if (!zap) {
        logger.warn(`[ErrorNotification] Zap not found: ${zapId}`);
        return;
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, zap.userId))
        .limit(1);

      if (!user?.email) {
        logger.warn(`[ErrorNotification] User email not found for zap: ${zapId}`);
        return;
      }

      // Send notification
      switch (notifyVia) {
        case "email":
          await this.sendEmailNotification(
            user.email,
            zap.name,
            errorMessage,
            notificationConfig?.email
          );
          break;
        case "webhook":
          if (notificationConfig?.webhookUrl) {
            await this.sendWebhookNotification(
              notificationConfig.webhookUrl,
              zap.name,
              errorMessage,
              runId
            );
          }
          break;
        case "slack":
          await this.sendSlackNotification(zap.userId, zap.name, errorMessage, runId);
          break;
      }

      logger.info(`[ErrorNotification] Sent ${notifyVia} notification for zap: ${zapId}`);
    } catch (error: any) {
      logger.error("[ErrorNotification] Failed to send notification", {
        error: error.message,
        zapId,
        runId,
      });
    }
  }

  /**
   * Send email notification via Resend
   */
  private static async sendEmailNotification(
    userEmail: string,
    zapName: string,
    errorMessage: string,
    fromEmail?: string
  ): Promise<void> {
    const RESEND_API_KEY = process.env.RESEND_API_KEY;
    if (!RESEND_API_KEY) {
      logger.warn("[ErrorNotification] RESEND_API_KEY not set, skipping email");
      return;
    }

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #e74c3c;">🚨 Workflow Failure Alert</h2>
        <p>Your workflow <strong>${zapName}</strong> has failed.</p>
        <div style="background: #f8f9fa; padding: 16px; border-radius: 4px; margin: 16px 0;">
          <p style="margin: 0;"><strong>Error:</strong></p>
          <pre style="margin: 8px 0 0 0; background: #fff; padding: 12px; border-radius: 4px; overflow-x: auto;">${errorMessage}</pre>
        </div>
        <p>
          <a href="${process.env.BASE_URL}/executions" 
             style="background: #3498db; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
            View Execution Details
          </a>
        </p>
        <p style="color: #7f8c8d; font-size: 12px; margin-top: 24px;">
          This is an automated alert from Zappy.
        </p>
      </div>
    `;

    await axios.post(
      "https://api.resend.com/emails",
      {
        from: `${process.env.RESEND_FROM_EMAIL || "noreply@resend.dev"}`,
        to: userEmail,
        subject: `🚨 Workflow Failed: ${zapName}`,
        html,
      },
      {
        headers: { Authorization: `Bearer ${RESEND_API_KEY}` },
        timeout: 10000,
      }
    );
  }

  /**
   * Send webhook notification
   */
  private static async sendWebhookNotification(
    webhookUrl: string,
    zapName: string,
    errorMessage: string,
    runId: string
  ): Promise<void> {
    await axios.post(
      webhookUrl,
      {
        event: "workflow.failed",
        timestamp: new Date().toISOString(),
        zapName,
        errorMessage,
        runId,
        url: `${process.env.BASE_URL}/executions/${runId}`,
      },
      { timeout: 10000 }
    );
  }

  /**
   * Send Slack notification
   */
  private static async sendSlackNotification(
    userId: string,
    zapName: string,
    errorMessage: string,
    runId: string
  ): Promise<void> {
    // Get user's Slack integration
    const [slackIntegration] = await db
      .select()
      .from(integrations)
      .where(
        and(eq(integrations.userId, userId), eq(integrations.service, "slack"))
      )
      .limit(1);

    if (!slackIntegration?.metadata?.webhookUrl) {
      logger.warn("[ErrorNotification] Slack webhook not configured");
      return;
    }

    await axios.post(
      (slackIntegration.metadata as any).webhookUrl,
      {
        text: `🚨 *Workflow Failed*\n\n*Workflow:* ${zapName}\n*Error:* \`${errorMessage}\`\n\n<${process.env.BASE_URL}/executions/${runId}|View Details>`,
      },
      { timeout: 8000 }
    );
  }

  /**
   * Acknowledge an error notification
   */
  static async acknowledgeNotification(notificationId: string): Promise<void> {
    await db
      .update(errorNotifications)
      .set({
        acknowledged: true,
        acknowledgedAt: new Date(),
      })
      .where(eq(errorNotifications.id, notificationId));
  }

  /**
   * Get unacknowledged notifications for a user
   */
  static async getUnacknowledgedNotifications(userId: string): Promise<any[]> {
    const userZaps = await db
      .select({ id: zaps.id })
      .from(zaps)
      .where(eq(zaps.userId, userId));

    if (userZaps.length === 0) return [];

    const zapIds = userZaps.map((z) => z.id);

    return await db
      .select()
      .from(errorNotifications)
      .where(
        and(
          eq(errorNotifications.acknowledged, false),
          eq(errorNotifications.zapId, zapIds[0]) // Simplified, should use inArray
        )
      )
      .limit(50);
  }
}

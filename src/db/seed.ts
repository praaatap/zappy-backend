import { db } from "../core/config/db";
import { users, zaps, actions, triggers, zapRuns } from "./schema";
import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";
import { logger } from "../core/utils/logger";

async function seed() {
  logger.info("🌱 Starting database seeding...");

  const testUserId = "user_2p5iN6z1B6X7X9z0Y1Z2A3B4C5D"; // Realistic Clerk ID

  // 1. Create Test User
  await db.insert(users).values({
    id: testUserId,
    name: "Alex Developer",
    email: "alex@example.com",
    imageUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=Alex",
  }).onConflictDoNothing();

  // 2. Create Template Zaps
  const zapTemplates = [
    {
      id: uuidv4(),
      name: "GitHub Issue → Slack Notification",
      description: "Automatically notify a Slack channel when a new GitHub issue is opened.",
      status: "active" as const,
      triggerType: "webhook",
      actions: [
        { type: "transform", metadata: { mapping: { message: "New Issue: {{title}} by {{user.login}}" } } },
        { type: "slack", metadata: { webhookUrl: "https://hooks.slack.com/services/mock", message: "{{message}}" } }
      ]
    },
    {
      id: uuidv4(),
      name: "E-commerce Filter → Discord",
      description: "Filter high-value orders and post to Discord.",
      status: "active" as const,
      triggerType: "webhook",
      actions: [
        { type: "condition", metadata: { field: "price", operator: "gt", value: "100" } },
        { type: "discord", metadata: { webhookUrl: "https://discord.com/api/webhooks/mock", message: "🔥 High value order: {{id}} for ${{price}}" } }
      ]
    },
    {
      id: uuidv4(),
      name: "Daily Health Check (External API)",
      description: "Ping an external monitoring service every minute.",
      status: "active" as const,
      triggerType: "schedule",
      actions: [
        { type: "http", metadata: { url: "https://status.example.com/api/v1/ping", method: "GET" } },
        { type: "log", metadata: { message: "Health check complete" } }
      ]
    },
    {
      id: uuidv4(),
      name: "AI Sentiment Analysis (Support)",
      description: "Analyze customer feedback with AI and alert on negative sentiment.",
      status: "active" as const,
      triggerType: "webhook",
      actions: [
        { 
          type: "ai", 
          metadata: { 
            prompt: "Is this feedback positive or negative? Respond with only one word: {{feedback}}",
            outputKey: "sentiment" 
          } 
        },
        { type: "condition", metadata: { field: "sentiment", operator: "eq", value: "Negative" } },
        { type: "slack", metadata: { webhookUrl: "https://hooks.slack.com/services/mock", message: "🚨 Urgent! Negative feedback received: {{feedback}}" } }
      ]
    }
  ];

  for (const template of zapTemplates) {
    const secret = crypto.randomBytes(24).toString("hex");
    
    // Create Zap
    await db.insert(zaps).values({
      id: template.id,
      userId: testUserId,
      name: template.name,
      description: template.description,
      status: template.status,
      webhookSecret: secret,
      isTemplate: true,
      totalRuns: 10,
      successRuns: 9,
      failedRuns: 1,
    }).onConflictDoNothing();

    // Create Trigger
    const triggerId = uuidv4();
    await db.insert(triggers).values({
      id: triggerId,
      zapId: template.id,
      type: template.triggerType,
      metadata: {},
    }).onConflictDoNothing();

    // Update zap with trigger reference
    await db.update(zaps).set({ triggerId }).where(eq(zaps.id, template.id));

    // Create Actions
    for (let i = 0; i < template.actions.length; i++) {
      await db.insert(actions).values({
        id: uuidv4(),
        zapId: template.id,
        type: template.actions[i].type,
        metadata: template.actions[i].metadata,
        sortingOrder: i,
      }).onConflictDoNothing();
    }

    // Add some mock history
    await db.insert(zapRuns).values({
      id: uuidv4(),
      zapId: template.id,
      status: "success",
      triggerPayload: { id: "ORD-123", price: 150 },
      actionResults: [
        { status: "success", type: template.actions[0].type, durationMs: 45 },
        { status: "success", type: template.actions[1].type, durationMs: 120 }
      ],
      durationMs: 165,
      completedAt: new Date(),
    });
  }

  logger.info("✅ Seeding complete! Database is ready for demo.");
}

// Support for eq helper (needed for update)
import { eq } from "drizzle-orm";

seed()
  .catch((e) => {
    logger.error("❌ Seeding failed", { error: e.message });
    process.exit(1);
  })
  .finally(() => process.exit(0));

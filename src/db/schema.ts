import { pgTable, serial, text, integer, jsonb, timestamp, boolean, uniqueIndex } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─────────────────────────────────────────────
// USERS
// ─────────────────────────────────────────────
export const users = pgTable("users", {
  id: text("id").primaryKey(), // Clerk User ID
  name: text("name"),
  email: text("email").notNull().unique(),
  imageUrl: text("image_url"),
  plan: text("plan").default("free").notNull(), // "free" | "pro" | "enterprise"
  usageQuota: jsonb("usage_quota").default({ monthlyRuns: 1000, usedRuns: 0 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ─────────────────────────────────────────────
// TEAMS / WORKSPACES
// ─────────────────────────────────────────────
export const teams = pgTable("teams", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: text("owner_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  plan: text("plan").default("free").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const teamMembers = pgTable("team_members", {
  id: text("id").primaryKey(),
  teamId: text("team_id").references(() => teams.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  role: text("role").default("member").notNull(), // "owner" | "admin" | "member"
  joinedAt: timestamp("joined_at").defaultNow(),
}, (table) => ({
  uniqTeamUser: uniqueIndex("team_members_uniq_idx").on(table.teamId, table.userId),
}));

// ─────────────────────────────────────────────
// INTEGRATIONS (OAuth tokens per user per service)
// ─────────────────────────────────────────────
export const integrations = pgTable("integrations", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  service: text("service").notNull(),         // "slack" | "discord" | "github" | "email"
  accessToken: text("access_token"),          // encrypted in prod
  refreshToken: text("refresh_token"),
  expiresAt: timestamp("expires_at"),
  metadata: jsonb("metadata").default({}),    // teamId, botUserId, etc.
  isActive: boolean("is_active").default(true),
  connectedAt: timestamp("connected_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  uniqUserService: uniqueIndex("integrations_user_service_idx").on(table.userId, table.service),
}));

// ─────────────────────────────────────────────
// ZAPS (Workflows)
// ─────────────────────────────────────────────
export const zaps = pgTable("zaps", {
  id: text("id").primaryKey(),
  name: text("name").notNull().default("Untitled Zap"),
  description: text("description").default(""),
  status: text("status").notNull().default("paused"), // "active" | "paused" | "draft"
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  teamId: text("team_id").references(() => teams.id, { onDelete: "set null" }),
  triggerId: text("trigger_id"),
  version: text("version").default("1.0.0"),
  publishedVersion: text("published_version"),
  isTemplate: boolean("is_template").default(false),
  webhookSecret: text("webhook_secret"),    // HMAC secret for secure webhook verification
  ipWhitelist: jsonb("ip_whitelist").default([]), // Allowed IPs for webhook
  totalRuns: integer("total_runs").default(0).notNull(),
  successRuns: integer("success_runs").default(0).notNull(),
  failedRuns: integer("failed_runs").default(0).notNull(),
  lastRunAt: timestamp("last_run_at"),
  workflowDag: jsonb("workflow_dag").default(null), // DAG structure for branching
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ─────────────────────────────────────────────
// TRIGGERS
// ─────────────────────────────────────────────
export const triggers = pgTable("triggers", {
  id: text("id").primaryKey(),
  zapId: text("zap_id").references(() => zaps.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // "webhook" | "schedule" | "polling" | "github" | "slack" | "manual"
  metadata: jsonb("metadata").default({}),
  isActive: boolean("is_active").default(true),
  lastPolledAt: timestamp("last_polled_at"), // For polling triggers
  pollInterval: integer("poll_interval"), // Seconds between polls
  createdAt: timestamp("created_at").defaultNow(),
});

// ─────────────────────────────────────────────
// ACTIONS
// ─────────────────────────────────────────────
export const actions = pgTable("actions", {
  id: text("id").primaryKey(),
  zapId: text("zap_id").references(() => zaps.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(), // "slack" | "discord" | "email" | "http"
  metadata: jsonb("metadata").default({}),
  sortingOrder: integer("sorting_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// ─────────────────────────────────────────────
// ZAP RUNS (Execution History)
// ─────────────────────────────────────────────
export const zapRuns = pgTable("zap_runs", {
  id: text("id").primaryKey(),
  zapId: text("zap_id").references(() => zaps.id, { onDelete: "cascade" }).notNull(),
  triggerPayload: jsonb("trigger_payload").default({}),
  actionResults: jsonb("action_results").default([]),
  status: text("status").notNull().default("pending"), // "pending" | "running" | "success" | "failed"
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  durationMs: integer("duration_ms"),
});

// ─────────────────────────────────────────────
// API KEYS
// ─────────────────────────────────────────────
export const apiKeys = pgTable("api_keys", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  keyHash: text("key_hash").notNull().unique(), // Store SHA-256 hash
  name: text("name").notNull(),
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// ─────────────────────────────────────────────
// AUDIT LOGS
// ─────────────────────────────────────────────
export const auditLogs = pgTable("audit_logs", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  zapId: text("zap_id").references(() => zaps.id, { onDelete: "set null" }), // Keep log even if zap is deleted
  action: text("action").notNull(),   // "create" | "update" | "delete" | "execute"
  entity: text("entity").notNull(),   // "zap" | "trigger" | "action"
  metadata: jsonb("metadata").default({}), // Diff or context
  timestamp: timestamp("timestamp").defaultNow(),
});

// ─────────────────────────────────────────────
// WEBHOOK LOGS (Feature #14: Webhook Inspector)
// ─────────────────────────────────────────────
export const webhookLogs = pgTable("webhook_logs", {
  id: text("id").primaryKey(),
  zapId: text("zap_id").references(() => zaps.id, { onDelete: "cascade" }).notNull(),
  payload: jsonb("payload").default({}),
  headers: jsonb("headers").default({}),
  sourceIp: text("source_ip"),
  signature: text("signature"),
  verified: boolean("verified").default(false),
  delivered: boolean("delivered").default(false),
  deliveredAt: timestamp("delivered_at"),
  errorMessage: text("error_message"),
  retryCount: integer("retry_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// ─────────────────────────────────────────────
// WORKFLOW VERSIONS (Feature #7: Versioning)
// ─────────────────────────────────────────────
export const workflowVersions = pgTable("workflow_versions", {
  id: text("id").primaryKey(),
  zapId: text("zap_id").references(() => zaps.id, { onDelete: "cascade" }).notNull(),
  version: text("version").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  trigger: jsonb("trigger").default({}),
  actions: jsonb("actions").default([]),
  workflowDag: jsonb("workflow_dag").default(null),
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  isPublished: boolean("is_published").default(false),
});

// ─────────────────────────────────────────────
// ERROR NOTIFICATIONS (Feature #8)
// ─────────────────────────────────────────────
export const errorNotifications = pgTable("error_notifications", {
  id: text("id").primaryKey(),
  zapId: text("zap_id").references(() => zaps.id, { onDelete: "cascade" }).notNull(),
  runId: text("run_id").notNull(),
  errorMessage: text("error_message").notNull(),
  notifiedVia: text("notified_via").notNull(), // "email" | "webhook" | "slack"
  notifiedAt: timestamp("notified_at").defaultNow(),
  acknowledged: boolean("acknowledged").default(false),
  acknowledgedAt: timestamp("acknowledged_at"),
});

// ─────────────────────────────────────────────
// TEMPLATE TAGS (Feature #12: Vector Search)
// ─────────────────────────────────────────────
export const templateTags = pgTable("template_tags", {
  id: text("id").primaryKey(),
  templateId: text("template_id").references(() => zaps.id, { onDelete: "cascade" }).notNull(),
  tag: text("tag").notNull(),
  embedding: jsonb("embedding").default(null), // Pinecone embedding reference
});

// ─────────────────────────────────────────────
// SUBSCRIPTIONS (Feature #17: Stripe Billing)
// ─────────────────────────────────────────────
export const subscriptions = pgTable("subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  plan: text("plan").notNull(), // "free" | "pro" | "enterprise"
  status: text("status").notNull().default("active"), // "active" | "canceled" | "past_due"
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ─────────────────────────────────────────────
// DEAD LETTER QUEUE (Feature #28: DLQ)
// ─────────────────────────────────────────────
export const deadLetterQueue = pgTable("dead_letter_queue", {
  id: text("id").primaryKey(),
  originalRunId: text("original_run_id").notNull(),
  zapId: text("zap_id").references(() => zaps.id, { onDelete: "set null" }),
  payload: jsonb("payload").default({}),
  error: text("error").notNull(),
  retryCount: integer("retry_count").default(0),
  maxRetries: integer("max_retries").default(3),
  status: text("status").notNull().default("pending"), // "pending" | "resolved" | "discarded"
  createdAt: timestamp("created_at").defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

// ─────────────────────────────────────────────
// RELATIONS
// ─────────────────────────────────────────────
export const usersRelations = relations(users, ({ many }) => ({
  zaps: many(zaps),
  integrations: many(integrations),
  apiKeys: many(apiKeys),
  auditLogs: many(auditLogs),
  teamMemberships: many(teamMembers),
  subscriptions: many(subscriptions),
}));

export const teamsRelations = relations(teams, ({ one, many }) => ({
  owner: one(users, { fields: [teams.ownerId], references: [users.id] }),
  members: many(teamMembers),
  zaps: many(zaps),
}));

export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  team: one(teams, { fields: [teamMembers.teamId], references: [teams.id] }),
  user: one(users, { fields: [teamMembers.userId], references: [users.id] }),
}));

export const integrationsRelations = relations(integrations, ({ one }) => ({
  user: one(users, { fields: [integrations.userId], references: [users.id] }),
}));

export const zapsRelations = relations(zaps, ({ one, many }) => ({
  user: one(users, { fields: [zaps.userId], references: [users.id] }),
  team: one(teams, { fields: [zaps.teamId], references: [teams.id] }),
  trigger: one(triggers, { fields: [zaps.triggerId], references: [triggers.id] }),
  actions: many(actions),
  runs: many(zapRuns),
  auditLogs: many(auditLogs),
  versions: many(workflowVersions),
  webhookLogs: many(webhookLogs),
  errorNotifications: many(errorNotifications),
}));

export const triggersRelations = relations(triggers, ({ one }) => ({
  zap: one(zaps, { fields: [triggers.zapId], references: [zaps.id] }),
}));

export const actionsRelations = relations(actions, ({ one }) => ({
  zap: one(zaps, { fields: [actions.zapId], references: [zaps.id] }),
}));

export const zapRunsRelations = relations(zapRuns, ({ one }) => ({
  zap: one(zaps, { fields: [zapRuns.zapId], references: [zaps.id] }),
}));

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  user: one(users, { fields: [apiKeys.userId], references: [users.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, { fields: [auditLogs.userId], references: [users.id] }),
  zap: one(zaps, { fields: [auditLogs.zapId], references: [zaps.id] }),
}));

export const webhookLogsRelations = relations(webhookLogs, ({ one }) => ({
  zap: one(zaps, { fields: [webhookLogs.zapId], references: [zaps.id] }),
}));

export const workflowVersionsRelations = relations(workflowVersions, ({ one }) => ({
  zap: one(zaps, { fields: [workflowVersions.zapId], references: [zaps.id] }),
  createdByUser: one(users, { fields: [workflowVersions.createdBy], references: [users.id] }),
}));

export const errorNotificationsRelations = relations(errorNotifications, ({ one }) => ({
  zap: one(zaps, { fields: [errorNotifications.zapId], references: [zaps.id] }),
}));

export const templateTagsRelations = relations(templateTags, ({ one }) => ({
  template: one(zaps, { fields: [templateTags.templateId], references: [zaps.id] }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  user: one(users, { fields: [subscriptions.userId], references: [users.id] }),
}));

export const deadLetterQueueRelations = relations(deadLetterQueue, ({ one }) => ({
  zap: one(zaps, { fields: [deadLetterQueue.zapId], references: [zaps.id] }),
}));

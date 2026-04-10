import { z } from "zod";

// ─────────────────────────────────────────────
// Sub-schemas
// ─────────────────────────────────────────────

export const TRIGGER_TYPES = ["webhook", "schedule", "github", "slack", "manual"] as const;
export const ACTION_TYPES = [
  "slack", "discord", "email", "http",
  "delay", "condition", "filter", "transform",
  "log", "set_variable", "ai", "code", "storage", "loop", "subzap"
] as const;

export const TriggerSchema = z.object({
  type: z.enum(TRIGGER_TYPES),
  metadata: z.record(z.unknown()).optional().default({}),
});

export const ActionSchema = z.object({
  type: z.enum(ACTION_TYPES),
  metadata: z.record(z.unknown()),
  sortingOrder: z.number().int().min(0).optional(),
});

// ─────────────────────────────────────────────
// Create Workflow
// ─────────────────────────────────────────────
export const CreateWorkflowSchema = z.object({
  name: z.string().min(1, "Name required").max(100).default("Untitled Zap"),
  description: z.string().max(500).optional().default(""),
  trigger: TriggerSchema.optional(),
  actions: z.array(ActionSchema).max(30, "Max 30 actions per zap").optional().default([]),
});

// ─────────────────────────────────────────────
// Update Workflow
// ─────────────────────────────────────────────
export const UpdateWorkflowSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  status: z.enum(["active", "paused"]).optional(),
}).strict();

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────
export type CreateWorkflowInput = z.infer<typeof CreateWorkflowSchema>;
export type UpdateWorkflowInput = z.infer<typeof UpdateWorkflowSchema>;
export type TriggerInput = z.infer<typeof TriggerSchema>;
export type ActionInput = z.infer<typeof ActionSchema>;

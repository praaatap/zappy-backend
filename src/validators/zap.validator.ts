import { z } from 'zod';

export const CreateZapSchema = z.object({
  name: z.string().min(3).max(100).optional(),
  description: z.string().max(500).optional(),
  trigger: z.object({
    type: z.string(),
    metadata: z.record(z.any()).optional(),
  }).optional(),
  actions: z.array(z.object({
    type: z.string(),
    metadata: z.record(z.any()).optional(),
  })).optional(),
});

export const UpdateZapSchema = z.object({
  name: z.string().min(3).max(100).optional(),
  description: z.string().max(500).optional(),
  status: z.enum(['active', 'paused']).optional(),
});

export type CreateZapDTO = z.infer<typeof CreateZapSchema>;
export type UpdateZapDTO = z.infer<typeof UpdateZapSchema>;

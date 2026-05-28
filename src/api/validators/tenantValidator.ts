import { z } from 'zod';

export const createTenantSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  plan: z.enum(['free', 'pro', 'enterprise']).optional().default('free'),
});

export const loginSchema = z.object({
  apiKey: z.string().min(10),
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;

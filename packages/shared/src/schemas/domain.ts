import { z } from 'zod';

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD calendar date');

export const themeModeSchema = z.enum(['light', 'dark', 'system']);

export const activityFrequencySchema = z.enum([
  'daily',
  'weekly',
  'monthly',
  'yearly',
]);

export const trackingTypeSchema = z.enum([
  'checkbox',
  'quantity',
  'duration',
  'numeric',
  'count',
]);

export const activityStatusSchema = z.enum(['active', 'paused', 'archived']);

export const createActivityInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: z.string().trim().max(500).nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  frequency: activityFrequencySchema,
  trackingType: trackingTypeSchema,
  targetValue: z.number().positive('Target must be greater than 0'),
  targetUnit: z.string().trim().min(1).max(32).default('times'),
  startDate: isoDateSchema,
  endDate: isoDateSchema.nullable().optional(),
  weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7).optional(),
  color: z.string().trim().max(20).nullable().optional(),
});

export type CreateActivityInput = z.infer<typeof createActivityInputSchema>;

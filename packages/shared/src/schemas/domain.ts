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

export const createCategoryInputSchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(40),
  color: z.string().trim().min(4).max(20).default('#2EA043'),
  icon: z.string().trim().min(1).max(32).default('tag'),
});

export const createActivityInputSchema = z
  .object({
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
    dayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
    color: z.string().trim().max(20).nullable().optional(),
  })
  .refine(
    (data) => !data.endDate || data.endDate >= data.startDate,
    { message: 'End date must be on or after start date', path: ['endDate'] }
  );

export const updateActivityInputSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  frequency: activityFrequencySchema.optional(),
  trackingType: trackingTypeSchema.optional(),
  targetValue: z.number().positive().optional(),
  targetUnit: z.string().trim().min(1).max(32).optional(),
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.nullable().optional(),
  weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7).optional(),
  dayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
  color: z.string().trim().max(20).nullable().optional(),
  status: activityStatusSchema.optional(),
});

export const recordProgressInputSchema = z.object({
  activityId: z.string().uuid(),
  logDate: isoDateSchema,
  value: z.number().min(0, 'Progress value cannot be negative'),
  note: z.string().trim().max(300).nullable().optional(),
  reason: z.string().trim().max(200).nullable().optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategoryInputSchema>;
export type CreateActivityInput = z.infer<typeof createActivityInputSchema>;
export type UpdateActivityInput = z.infer<typeof updateActivityInputSchema>;
export type RecordProgressInput = z.infer<typeof recordProgressInputSchema>;

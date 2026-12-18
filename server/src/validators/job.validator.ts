import { z } from 'zod';

export const jobListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(12),
  cursor: z.string().min(1).max(40).optional(),
  category: z.string().trim().max(50).optional(),
  fresherOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  search: z.string().trim().max(100).optional(),
});

/** Admin list: same filters plus active/inactive status */
export const adminJobListQuerySchema = jobListQuerySchema.extend({
  status: z.enum(['all', 'active', 'inactive']).default('all'),
});

export const createJobSchema = z.object({
  title: z.string().trim().min(2).max(150),
  company: z.string().trim().min(2).max(150),
  location: z.string().trim().min(2).max(150),
  category: z.string().trim().min(2).max(50),
  jobType: z.string().trim().min(2).max(50),
  salaryRange: z.string().trim().min(1).max(80),
  isFresherFriendly: z.boolean().default(false),
  description: z.string().trim().min(10).max(10000),
  cardTheme: z.enum(['SKY', 'CORAL', 'PURPLE']).default('SKY'),
});

export const updateJobStatusSchema = z.object({
  isActive: z.boolean(),
});
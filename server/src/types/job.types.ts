import type { z } from 'zod';
import type { Job } from '../generated/prisma';
import type {
  adminJobListQuerySchema,
  createJobSchema,
  jobListQuerySchema,
  updateJobStatusSchema,
} from '../validators/job.validator';

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type JobListQuery = z.infer<typeof jobListQuerySchema>;
export type AdminJobListQuery = z.infer<typeof adminJobListQuerySchema>;
export type UpdateJobStatusInput = z.infer<typeof updateJobStatusSchema>;

export type JobListItem = Pick<
  Job,
  | 'id'
  | 'title'
  | 'company'
  | 'location'
  | 'category'
  | 'jobType'
  | 'salaryRange'
  | 'isFresherFriendly'
  | 'cardTheme'
  | 'createdAt'
>;

export type AdminJobListItem = JobListItem & Pick<Job, 'isActive'>;

export interface JobFeed {
  items: JobListItem[];
  nextCursor: string | null;
}

export interface AdminJobFeed {
  items: AdminJobListItem[];
  nextCursor: string | null;
}
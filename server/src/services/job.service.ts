import { prisma } from '../config/db';
import { Prisma } from '../generated/prisma';
import type {
  AdminJobFeed,
  AdminJobListQuery,
  CreateJobInput,
  JobFeed,
  JobListQuery,
} from '../types';
import { AppError } from '../utils/AppError';
import { CacheService } from './cache.service';

const CACHE_NS = 'jobs';
const FEED_TTL_SECONDS = 60;

const JOB_LIST_SELECT = {
  id: true,
  title: true,
  company: true,
  location: true,
  category: true,
  jobType: true,
  salaryRange: true,
  isFresherFriendly: true,
  cardTheme: true,
  createdAt: true,
} satisfies Prisma.JobSelect;

const ADMIN_JOB_LIST_SELECT = { ...JOB_LIST_SELECT, isActive: true } satisfies Prisma.JobSelect;

interface Filters {
  category?: string;
  fresherOnly?: boolean;
  search?: string;
}

const buildWhere = (filters: Filters, isActive?: boolean): Prisma.JobWhereInput => {
  const where: Prisma.JobWhereInput = {};
  if (isActive !== undefined) where.isActive = isActive;
  if (filters.category && filters.category !== 'All') where.category = filters.category;
  if (filters.fresherOnly) where.isFresherFriendly = true;
  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { company: { contains: filters.search, mode: 'insensitive' } },
      { location: { contains: filters.search, mode: 'insensitive' } },
    ];
  }
  return where;
};

/** We fetch limit+1 rows; the extra row tells us whether another page exists. */
const paginate = <T extends { id: string }>(rows: T[], limit: number) => {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
};

const ORDER_BY = [{ createdAt: 'desc' }, { id: 'desc' }] as Prisma.JobOrderByWithRelationInput[];

export class JobService {
  /** Public feed. Keyset (cursor) pagination: constant cost per page no matter how deep users scroll. */
  static async listActiveJobs(query: JobListQuery): Promise<JobFeed> {
    const { limit, cursor, category, fresherOnly, search } = query;

    let cacheKey: string | null = null;
    if (!search) {
      const version = await CacheService.getVersion(CACHE_NS);
      cacheKey = `jobs:v${version}:c=${category || 'all'}:f=${fresherOnly}:l=${limit}:cur=${cursor ?? 'first'}`;
      const cached = await CacheService.getJson<JobFeed>(cacheKey);
      if (cached) return cached;
    }

    const rows = await prisma.job.findMany({
      where: buildWhere({ category, fresherOnly, search }, true),
      orderBy: ORDER_BY,
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: JOB_LIST_SELECT,
    });

    const result: JobFeed = paginate(rows, limit);
    if (cacheKey) await CacheService.setJson(cacheKey, result, FEED_TTL_SECONDS);
    return result;
  }

  /** Admin feed: includes inactive jobs, never cached (admins must see changes instantly). */
  static async listJobsForAdmin(query: AdminJobListQuery): Promise<AdminJobFeed> {
    const { limit, cursor, category, fresherOnly, search, status } = query;
    const isActive = status === 'all' ? undefined : status === 'active';

    const rows = await prisma.job.findMany({
      where: buildWhere({ category, fresherOnly, search }, isActive),
      orderBy: ORDER_BY,
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: ADMIN_JOB_LIST_SELECT,
    });

    return paginate(rows, limit);
  }

  static async getJobById(id: string) {
    const job = await prisma.job.findFirst({ where: { id, isActive: true } });
    if (!job) throw new AppError('Job not found', 404);
    return job;
  }

  static async createJob(adminId: string, data: CreateJobInput) {
    const job = await prisma.job.create({ data: { ...data, postedById: adminId } });
    await CacheService.bumpVersion(CACHE_NS); // O(1) invalidation of every cached feed page
    return job;
  }

  /**
   * Soft remove / restore. Inactive jobs vanish from the public feed and can't be
   * applied to, but existing applications are kept. Reversible.
   * P2025 (not found) is mapped to 404 by errorHandler.
   */
  static async setJobStatus(id: string, isActive: boolean) {
    const job = await prisma.job.update({
      where: { id },
      data: { isActive },
      select: { id: true, isActive: true },
    });
    await CacheService.bumpVersion(CACHE_NS);
    return job;
  }

  /** Permanent delete. Cascades to the job's applications and saved-job rows. Not reversible. */
  static async deleteJob(id: string): Promise<void> {
    await prisma.job.delete({ where: { id } });
    await CacheService.bumpVersion(CACHE_NS);
  }
}
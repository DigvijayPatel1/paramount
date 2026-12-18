import { JobService } from '../services/job.service';
import { asyncHandler } from '../utils/asyncHandler';
import { idParamSchema } from '../validators/common.validator';
import {
  adminJobListQuerySchema,
  createJobSchema,
  jobListQuerySchema,
  updateJobStatusSchema,
} from '../validators/job.validator';

export const JobController = {
  list: asyncHandler(async (req, res) => {
    const feed = await JobService.listActiveJobs(jobListQuerySchema.parse(req.query));
    res.json({ success: true, ...feed });
  }),

  getById: asyncHandler(async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const job = await JobService.getJobById(id);
    res.json({ success: true, job });
  }),

  // ---- Admin only ----

  adminList: asyncHandler(async (req, res) => {
    const feed = await JobService.listJobsForAdmin(adminJobListQuerySchema.parse(req.query));
    res.json({ success: true, ...feed });
  }),

  create: asyncHandler(async (req, res) => {
    const job = await JobService.createJob(req.user!.id, createJobSchema.parse(req.body));
    res.status(201).json({ success: true, job });
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const { isActive } = updateJobStatusSchema.parse(req.body);
    const job = await JobService.setJobStatus(id, isActive);
    res.json({ success: true, job });
  }),

  remove: asyncHandler(async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    await JobService.deleteJob(id);
    res.json({ success: true, message: 'Job deleted permanently' });
  }),
};
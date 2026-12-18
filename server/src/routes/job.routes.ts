import { Router } from 'express';
import { ApplicationController } from '../controllers/application.controller';
import { JobController } from '../controllers/job.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { applyLimiter } from '../middleware/rateLimiter';
import { uploadResume } from '../middleware/upload.middleware';

const router = Router();
const adminOnly = [authenticate, authorize('ADMIN')];

// Public
router.get('/', JobController.list);

// Admin (declared BEFORE '/:id' so "admin" isn't treated as a job id)
router.get('/admin/all', ...adminOnly, JobController.adminList);
router.post('/', ...adminOnly, JobController.create);
router.patch('/:id/status', ...adminOnly, JobController.updateStatus); // deactivate / reactivate
router.delete('/:id', ...adminOnly, JobController.remove); // permanent delete

// Public job detail
router.get('/:id', JobController.getById);

// Apply with resume: logged-in users only.
// Order matters: auth -> per-user rate limit -> parse file in memory -> controller
router.post('/:id/apply', authenticate, applyLimiter, uploadResume, ApplicationController.apply);

export default router;
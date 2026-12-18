import { Router } from 'express';
import authRoutes from './auth.routes';
import jobRoutes from './job.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/jobs', jobRoutes);

export default router;
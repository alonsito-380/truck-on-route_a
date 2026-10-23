import { Router } from 'express';
import { authRoutes } from './authRoutes.js';
import { meRoutes } from './meRoutes.js';
import { systemRoutes } from './systemRoutes.js';

/** Every router mounted under /api/v1. */
export const apiRoutes = Router();

apiRoutes.use(systemRoutes);
apiRoutes.use('/auth', authRoutes);
apiRoutes.use('/me', meRoutes);

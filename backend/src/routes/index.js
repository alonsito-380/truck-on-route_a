import { Router } from 'express';
import { adminRoutes } from './admin/index.js';
import { authRoutes } from './authRoutes.js';
import { coloniaRoutes } from './coloniaRoutes.js';
import { driverRoutes } from './driverRoutes.js';
import { gpsRoutes } from './gpsRoutes.js';
import { helpRoutes } from './helpRoutes.js';
import { meRoutes } from './meRoutes.js';
import { systemRoutes } from './systemRoutes.js';

/** Every router mounted under /api/v1. */
export const apiRoutes = Router();

apiRoutes.use(systemRoutes);
apiRoutes.use('/admin', adminRoutes);
apiRoutes.use('/auth', authRoutes);
apiRoutes.use('/colonias', coloniaRoutes);
apiRoutes.use('/driver', driverRoutes);
apiRoutes.use('/gps', gpsRoutes);
apiRoutes.use('/help', helpRoutes);
apiRoutes.use('/me', meRoutes);

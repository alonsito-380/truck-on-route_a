import { Router } from 'express';
import * as driverController from '../controllers/driverController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { requireRole } from '../middlewares/requireRole.js';

export const driverRoutes = Router();

driverRoutes.use(authenticate, requireRole('driver'));
driverRoutes.get('/me/status', driverController.status);
driverRoutes.get('/me/today', driverController.today);
driverRoutes.get('/me/schedule', driverController.schedule);
driverRoutes.get('/me/offline', driverController.offline);

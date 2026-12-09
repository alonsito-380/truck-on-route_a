import { Router } from 'express';
import * as driverController from '../controllers/driverController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { perMinute } from '../middlewares/rateLimit.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { driverReportBody } from './schemas/driverSchemas.js';

export const driverRoutes = Router();

driverRoutes.use(authenticate, requireRole('driver'));
driverRoutes.get('/me/status', driverController.status);
driverRoutes.get('/me/today', driverController.today);
driverRoutes.get('/me/schedule', driverController.schedule);
driverRoutes.get('/me/offline', driverController.offline);
// The truck's location only comes from its GPS (gpsRoutes); the phone sends none.
driverRoutes.post('/me/route/start', driverController.startRoute);
driverRoutes.post('/me/route/finish', driverController.finishRoute);
driverRoutes.post(
  '/me/reports',
  perMinute(10, { keyGenerator: (req) => `driver-report:${req.user.id}` }),
  validate({ body: driverReportBody }),
  driverController.createReport,
);

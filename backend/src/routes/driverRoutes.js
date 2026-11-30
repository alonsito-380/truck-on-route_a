import { Router } from 'express';
import * as driverController from '../controllers/driverController.js';
import * as gpsController from '../controllers/gpsController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { perMinute } from '../middlewares/rateLimit.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { gpsBodySchema } from './schemas/gpsSchemas.js';

export const driverRoutes = Router();

driverRoutes.use(authenticate, requireRole('driver'));
driverRoutes.get('/me/status', driverController.status);
driverRoutes.get('/me/today', driverController.today);
driverRoutes.get('/me/schedule', driverController.schedule);
driverRoutes.get('/me/offline', driverController.offline);
// Backup location from the driver's phone during an assignment (contracts/gps-ingest.md).
driverRoutes.post(
  '/me/positions',
  perMinute(20, { keyGenerator: (req) => `driver:${req.user.id}` }),
  validate({ body: gpsBodySchema }),
  gpsController.receiveDriverPosition,
);

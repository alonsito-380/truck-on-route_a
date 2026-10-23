import { Router } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import * as gpsController from '../controllers/gpsController.js';
import { deviceAuth } from '../middlewares/deviceAuth.js';
import { perMinute } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import { gpsBodySchema } from './schemas/gpsSchemas.js';

// The only endpoint that writes truck positions (FR-013). Devices authenticate with their own
// id and key instead of a user session.
export const gpsRoutes = Router();

gpsRoutes.post(
  '/positions',
  perMinute(12, { keyGenerator: (req) => req.get('x-device-id') ?? ipKeyGenerator(req.ip) }),
  deviceAuth,
  validate({ body: gpsBodySchema }),
  gpsController.receivePositions,
);

import express, { Router } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import * as gpsController from '../controllers/gpsController.js';
import { deviceAuth } from '../middlewares/deviceAuth.js';
import { perMinute } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import { gpsBodySchema } from './schemas/gpsSchemas.js';

// Truck positions from GPS devices (contracts/gps-ingest.md). Devices authenticate with their
// own id and key instead of a user session. The driver's phone backup lives in driverRoutes.
export const gpsRoutes = Router();

// Per device AND per IP, so nobody can use up a real device's quota by sending its id.
const perDevice = (getDeviceId) =>
  perMinute(30, { keyGenerator: (req) => `${getDeviceId(req) ?? '-'}|${ipKeyGenerator(req.ip)}` });
// Ceiling for one IP whatever device ids it sends.
gpsRoutes.use(perMinute(300, { keyGenerator: (req) => ipKeyGenerator(req.ip) }));

gpsRoutes.post(
  '/positions',
  perDevice((req) => req.get('x-device-id')),
  deviceAuth,
  validate({ body: gpsBodySchema }),
  gpsController.receivePositions,
);

// OsmAnd / Traccar Client: GET with query string, or POST with a form or the JSON of Traccar
// Client 9+. The key can be part of the path so devices that only take a URL can send it.
const osmand = [
  express.urlencoded({ extended: false, limit: '10kb', parameterLimit: 30 }),
  perDevice((req) => req.query.id ?? req.body?.id ?? req.body?.device_id),
  gpsController.receiveOsmand,
];
gpsRoutes.get('/osmand', ...osmand);
gpsRoutes.post('/osmand', ...osmand);
gpsRoutes.get('/osmand/:key', ...osmand);
gpsRoutes.post('/osmand/:key', ...osmand);

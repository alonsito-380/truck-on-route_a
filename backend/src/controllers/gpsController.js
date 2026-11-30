import { authenticateDevice } from '../middlewares/deviceAuth.js';
import { AppError } from '../middlewares/errorHandler.js';
import * as assignmentModel from '../models/assignmentModel.js';
import * as gpsDeviceModel from '../models/gpsDeviceModel.js';
import * as truckModel from '../models/truckModel.js';
import { positionSchema } from '../routes/schemas/gpsSchemas.js';
import { ingestPositions } from '../services/gps/ingestService.js';
import { parseOsmand } from '../services/gps/osmand.js';

// The driver's phone only reports while the truck's own GPS is silent for this long.
export const PHONE_BACKUP_AFTER_MS = 2 * 60 * 1000;

function validationError(issues) {
  const fields = {};
  for (const issue of issues) fields[issue.path.join('.') || 'body'] ??= issue.message;
  return new AppError(400, 'VALIDATION_ERROR', 'Revisa los datos enviados', fields);
}

/**
 * POST /api/v1/gps/positions. Saves every position, keeps the newest as the truck's last
 * position and answers 202; the ETA and notification stages run afterwards.
 */
export async function receivePositions(req, res) {
  const result = await ingestPositions({
    truck: req.truck,
    deviceId: req.device.id,
    positions: req.valid.body,
  });
  const body = { accepted: result.accepted, ignoredStale: result.ignoredStale };
  if (result.duplicates > 0) body.duplicates = result.duplicates;
  res.status(202).json(body);
}

/**
 * GET/POST /api/v1/gps/osmand[/:key]: OsmAnd protocol (Traccar Client and compatible
 * trackers). `id` is the device id registered in the panel; the key goes in the URL path,
 * the `key` parameter or the X-Device-Key header. Answers 200 "OK" as these clients expect.
 */
export async function receiveOsmand(req, res) {
  const { deviceUid, key, position } = parseOsmand({
    query: req.query,
    body: req.body,
    params: req.params,
  });
  const { device, truck } = await authenticateDevice(deviceUid, key ?? req.get('x-device-key'));
  const parsed = positionSchema.safeParse(position);
  if (!parsed.success) throw validationError(parsed.error.issues);
  await ingestPositions({ truck, deviceId: device.id, positions: [parsed.data] });
  res.status(200).type('text/plain').send('OK');
}

/**
 * POST /api/v1/driver/me/positions: backup from the driver's phone while on an assignment.
 * Saved only when the truck's GPS device has been silent for PHONE_BACKUP_AFTER_MS (or the
 * truck has none); otherwise the device's positions win and the phone's are not stored.
 */
export async function receiveDriverPosition(req, res) {
  const assignment = await assignmentModel.findActiveByDriver(req.user.id);
  if (!assignment) {
    throw new AppError(409, 'NO_ASSIGNMENT', 'No tienes una ruta asignada en este momento');
  }
  const [truck, device] = await Promise.all([
    truckModel.findById(assignment.truckId),
    gpsDeviceModel.findByTruck(assignment.truckId),
  ]);
  if (!truck || truck.status === 'retired') {
    throw new AppError(409, 'NO_ASSIGNMENT', 'No tienes una ruta asignada en este momento');
  }
  const lastSeen = device?.lastSeenAt ? new Date(device.lastSeenAt).getTime() : 0;
  const deviceActive = device?.isEnabled && Date.now() - lastSeen < PHONE_BACKUP_AFTER_MS;
  if (deviceActive) return res.status(202).json({ accepted: 0, usedDevice: true });

  const result = await ingestPositions({
    truck: {
      id: truck.id,
      economicNumber: truck.economicNumber,
      status: truck.status,
      lastRecordedAt: truck.lastRecordedAt ?? null,
      lastReceivedAt: truck.lastReceivedAt ?? null,
    },
    positions: req.valid.body,
    source: 'phone',
  });
  return res.status(202).json({ accepted: result.accepted, usedDevice: false });
}

import { authenticateDevice } from '../middlewares/deviceAuth.js';
import { AppError } from '../middlewares/errorHandler.js';
import { positionSchema } from '../routes/schemas/gpsSchemas.js';
import { ingestPositions } from '../services/gps/ingestService.js';
import { parseOsmand } from '../services/gps/osmand.js';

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

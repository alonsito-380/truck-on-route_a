import { withTransaction } from '../config/db.js';
import { logger } from '../config/logger.js';
import * as gpsDeviceModel from '../models/gpsDeviceModel.js';
import * as positionModel from '../models/positionModel.js';
import * as truckModel from '../models/truckModel.js';
import { processPositions } from '../services/gps/positionPipeline.js';

/**
 * POST /api/v1/gps/positions. Saves every position, keeps the newest as the truck's last
 * position and answers 202 before running the ETA and notification stages.
 */
export async function receivePositions(req, res) {
  const truck = req.truck;
  const receivedAt = new Date();
  const previousRecordedAt = truck.lastRecordedAt ? new Date(truck.lastRecordedAt).getTime() : null;

  const rows = req.valid.body
    .map((p) => ({ ...p, truckId: truck.id, recordedAt: new Date(p.recordedAt), receivedAt }))
    .sort((a, b) => a.recordedAt - b.recordedAt);

  const saved = await withTransaction(async (conn) => {
    const inserted = await positionModel.insertBatch(conn, rows);
    await truckModel.updateLastPositionIfNewer(truck.id, rows[rows.length - 1], receivedAt, conn);
    await gpsDeviceModel.touchLastSeen(req.device.id, receivedAt, conn);
    return inserted;
  });

  // Positions older than the last known one stay in history but do not move the truck.
  const fresh = saved.filter(
    (p) => previousRecordedAt === null || p.recordedAt.getTime() > previousRecordedAt,
  );
  res.status(202).json({ accepted: saved.length, ignoredStale: saved.length - fresh.length });

  if (fresh.length > 0) {
    const current = { ...truck, lastReceivedAt: receivedAt };
    processPositions(current, fresh).catch((error) =>
      logger.error({ err: { message: error.message }, truckId: truck.id }, 'pipeline failed'),
    );
  }
}

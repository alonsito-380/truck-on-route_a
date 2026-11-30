import { execute, withTransaction } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import * as gpsDeviceModel from '../../models/gpsDeviceModel.js';
import * as positionModel from '../../models/positionModel.js';
import * as truckModel from '../../models/truckModel.js';
import { processPositions } from './positionPipeline.js';

/**
 * Drops repeated positions: the same recordedAt twice in one request, or one already stored for
 * the truck (devices resend their buffer when they did not get an answer).
 */
async function withoutDuplicates(truckId, rows) {
  const seen = new Set();
  const unique = rows.filter((row) => {
    const time = row.recordedAt.getTime();
    if (seen.has(time)) return false;
    seen.add(time);
    return true;
  });
  if (unique.length === 0) return unique;
  const stored = await execute(
    `SELECT recorded_at FROM truck_positions
     WHERE truck_id = ? AND recorded_at IN (${unique.map(() => '?').join(', ')})`,
    [truckId, ...unique.map((row) => row.recordedAt)],
  );
  const storedTimes = new Set(stored.map((row) => new Date(row.recorded_at).getTime()));
  return unique.filter((row) => !storedTimes.has(row.recordedAt.getTime()));
}

/**
 * Saves validated positions for a truck and starts the live pipeline (ETA, notices, Socket.IO).
 * A device clock up to the validation limit ahead of the server is clamped to the server time,
 * so one wrong clock cannot hide the newer positions that follow.
 * Returns { accepted, ignoredStale, duplicates }.
 */
export async function ingestPositions({ truck, deviceId = null, positions, source = 'device' }) {
  const receivedAt = new Date();
  const previousRecordedAt = truck.lastRecordedAt ? new Date(truck.lastRecordedAt).getTime() : null;

  const rows = positions
    .map((p) => {
      const recordedAt = new Date(p.recordedAt);
      return {
        ...p,
        truckId: truck.id,
        source,
        recordedAt: recordedAt > receivedAt ? receivedAt : recordedAt,
        receivedAt,
      };
    })
    .sort((a, b) => a.recordedAt - b.recordedAt);

  const unique = await withoutDuplicates(truck.id, rows);
  const saved =
    unique.length === 0
      ? []
      : await withTransaction(async (conn) => {
          const inserted = await positionModel.insertBatch(conn, unique);
          await truckModel.updateLastPositionIfNewer(
            truck.id,
            unique[unique.length - 1],
            receivedAt,
            conn,
          );
          if (deviceId) await gpsDeviceModel.touchLastSeen(deviceId, receivedAt, conn);
          return inserted;
        });
  if (saved.length === 0 && deviceId) await gpsDeviceModel.touchLastSeen(deviceId, receivedAt);

  // Positions older than the last known one stay in history but do not move the truck.
  const fresh = saved.filter(
    (p) => previousRecordedAt === null || p.recordedAt.getTime() > previousRecordedAt,
  );
  if (fresh.length > 0) {
    const current = { ...truck, lastReceivedAt: receivedAt };
    processPositions(current, fresh).catch((error) =>
      logger.error({ err: { message: error.message }, truckId: truck.id }, 'pipeline failed'),
    );
  }
  return {
    accepted: saved.length,
    ignoredStale: saved.length - fresh.length,
    duplicates: rows.length - unique.length,
  };
}

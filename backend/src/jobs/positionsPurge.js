import { TZDate } from '@date-fns/tz';
import { POSITION_RETENTION_DAYS } from '../config/constants.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import * as positionModel from '../models/positionModel.js';

const RUN_AT_HOUR = 3;
const BATCH_SIZE = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;

let timer = null;

/** Deletes positions older than 30 days in batches (FR-057). trucks.last_* is never touched. */
export async function purgeOldPositions(now = new Date()) {
  const cutoff = new Date(now.getTime() - POSITION_RETENTION_DAYS * DAY_MS);
  let total = 0;
  let deleted;
  do {
    deleted = await positionModel.deleteOlderThan(cutoff, BATCH_SIZE);
    total += deleted;
  } while (deleted > 0);
  return total;
}

/** Milliseconds until the next 03:00 in APP_TIMEZONE. */
export function msUntilNextRun(now = new Date(), tz = env.APP_TIMEZONE) {
  const local = new TZDate(now, tz);
  const next = new TZDate(
    local.getFullYear(),
    local.getMonth(),
    local.getDate(),
    RUN_AT_HOUR,
    0,
    0,
    tz,
  );
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}

function schedule() {
  timer = setTimeout(async () => {
    try {
      const total = await purgeOldPositions();
      logger.info({ deleted: total }, 'old truck positions purged');
    } catch (error) {
      logger.error({ err: { message: error.message } }, 'positions purge failed');
    }
    schedule();
  }, msUntilNextRun());
}

export const positionsPurgeJob = {
  name: 'positionsPurge',
  start: schedule,
  stop() {
    clearTimeout(timer);
    timer = null;
  },
};

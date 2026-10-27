import { SIGNAL_CHECK_INTERVAL_MS } from '../config/constants.js';
import { logger } from '../config/logger.js';
import * as truckModel from '../models/truckModel.js';
import { emitToAdmins, emitToRoute } from '../sockets/emitters.js';
import { displayStatus } from '../services/trucks/displayStatus.js';
import { recordJobRun } from './index.js';

// Last status seen per truck. The first pass only fills it, so a restart does not flood clients.
const lastStatus = new Map();
let timer = null;
let primed = false;

/** One check: emits truck:status for every truck whose shown status changed. */
export async function checkSignals(now = new Date()) {
  const trucks = await truckModel.listForSignalCheck();
  for (const truck of trucks) {
    const status = displayStatus(truck, { now, hasAssignment: truck.activeRouteId !== null });
    const previous = lastStatus.get(truck.id);
    lastStatus.set(truck.id, status);
    if (!primed || previous === status) continue;

    const payload = {
      truckId: truck.id,
      displayStatus: status,
      lastReceivedAt: truck.lastReceivedAt ? new Date(truck.lastReceivedAt).toISOString() : null,
    };
    emitToAdmins('truck:status', payload);
    if (truck.activeRouteId) emitToRoute(truck.activeRouteId, 'truck:status', payload);
  }
  primed = true;
  recordJobRun('signalWatcher', now);
}

/** For tests. */
export function resetSignalWatcher() {
  lastStatus.clear();
  primed = false;
}

export const signalWatcherJob = {
  name: 'signalWatcher',
  start() {
    const run = () =>
      checkSignals().catch((error) =>
        logger.error({ err: { message: error.message } }, 'signal watcher failed'),
      );
    run();
    timer = setInterval(run, SIGNAL_CHECK_INTERVAL_MS);
  },
  stop() {
    clearInterval(timer);
    timer = null;
  },
};

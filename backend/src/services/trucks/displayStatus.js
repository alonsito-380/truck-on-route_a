import { NO_SIGNAL_THRESHOLD_MS } from '../../config/constants.js';

/**
 * Status shown in the app and the panel (not stored):
 * out_of_service → no_signal (> 5 min without a position) → on_route (assigned) → idle.
 * Retired trucks are never shown, so they return null.
 */
export function displayStatus(truck, { now = new Date(), hasAssignment = false } = {}) {
  if (truck.status === 'retired') return null;
  if (truck.status === 'maintenance' || truck.status === 'out_of_service') return 'out_of_service';
  const lastReceived = truck.lastReceivedAt ? new Date(truck.lastReceivedAt).getTime() : null;
  if (lastReceived === null || now.getTime() - lastReceived > NO_SIGNAL_THRESHOLD_MS) {
    return 'no_signal';
  }
  return hasAssignment ? 'on_route' : 'idle';
}

// In-memory progress of each truck along its route (meters from the start of the path).
import { projectPoint } from './routeGeometry.js';

const WINDOW_BACK_M = 200;
const WINDOW_AHEAD_M = 2000;
// Look just ahead first: on a street used in both directions the nearby continuation is the
// right match, not the same street 1 km later.
const NEAR_AHEAD_M = 300;
const NEAR_MATCH_M = 30;
const SAMPLE_WINDOW_MS = 30 * 60 * 1000;
// If the windowed projection lands this far from the path, try the whole route: the truck may
// have restarted the route or the server may have lost track of it.
const REANCHOR_DISTANCE_M = 75;
const REANCHOR_GAIN_M = 25;

const states = new Map();

/**
 * Projects a GPS point onto the route. Progress only moves forward, and it is searched only
 * between −200 m and +2 km of the previous progress so routes that use the same street twice
 * stay monotonic. Returns { progressM, samples } where samples are { t, progressM } of the last
 * 30 minutes.
 */
export function update(truckId, route, point, recordedAt) {
  const t = new Date(recordedAt).getTime();
  let state = states.get(truckId);
  if (state && state.routeId !== route.id) state = null;

  let progressM;
  if (!state) {
    progressM = projectPoint(route.path, point).progressM;
    state = { routeId: route.id, progressM, samples: [] };
  } else {
    const fromM = state.progressM - WINDOW_BACK_M;
    const near = projectPoint(route.path, point, { fromM, toM: state.progressM + NEAR_AHEAD_M });
    const windowed =
      near.distanceM <= NEAR_MATCH_M
        ? near
        : projectPoint(route.path, point, { fromM, toM: state.progressM + WINDOW_AHEAD_M });
    progressM = Math.max(state.progressM, windowed.progressM);
    if (windowed.distanceM > REANCHOR_DISTANCE_M) {
      const anywhere = projectPoint(route.path, point);
      if (anywhere.distanceM + REANCHOR_GAIN_M < windowed.distanceM) {
        progressM = anywhere.progressM;
        state.samples = [];
      }
    }
  }

  state.progressM = progressM;
  state.samples = state.samples.filter((s) => t - s.t <= SAMPLE_WINDOW_MS);
  state.samples.push({ t, progressM });
  states.set(truckId, state);
  return { progressM, samples: [...state.samples] };
}

/** Last known state of a truck on a route, or null. */
export function get(truckId, routeId) {
  const state = states.get(truckId);
  return state && state.routeId === routeId ? { ...state, samples: [...state.samples] } : null;
}

/** Forget a truck (its assignment or route changed). */
export function reset(truckId) {
  states.delete(truckId);
}

/** For tests. */
export function resetAll() {
  states.clear();
}

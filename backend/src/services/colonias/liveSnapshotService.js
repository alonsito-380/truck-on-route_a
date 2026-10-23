import { AppError } from '../../middlewares/errorHandler.js';
import * as addressModel from '../../models/addressModel.js';
import * as assignmentModel from '../../models/assignmentModel.js';
import * as coloniaModel from '../../models/coloniaModel.js';
import * as routeModel from '../../models/routeModel.js';
import * as truckModel from '../../models/truckModel.js';
import * as visitModel from '../../models/visitModel.js';
import { serviceDate, timeToMinutes, weekday } from '../../utils/time.js';
import { colonyEta, etaRank, homeEta } from '../eta/etaCalculator.js';
import * as progressTracker from '../eta/progressTracker.js';
import { getRoute } from '../eta/routeCache.js';
import { projectPoint } from '../eta/routeGeometry.js';
import { estimateSpeedMps } from '../eta/speedEstimator.js';
import { approxTimeFor, nextService } from '../schedule/nextServiceService.js';
import { getDefaultSpeedKmh } from '../settings/appSettings.js';
import { displayStatus } from '../trucks/displayStatus.js';

// Home projections depend only on the route and the home point, so they are cached.
const homeProjections = new Map();

function homeProgressFor(route, location) {
  const key = `${route.id}:${location.coordinates.join(',')}`;
  if (!homeProjections.has(key)) {
    homeProjections.set(key, projectPoint(route.path, location.coordinates).progressM);
  }
  return homeProjections.get(key);
}

/** Where the truck is on its route: tracker state, or its last position of today. */
function currentProgress(truck, route, date) {
  const tracked = progressTracker.get(truck.id, route.id);
  if (tracked) return tracked;
  const hasPositionToday = truck.lastRecordedAt && serviceDate(truck.lastRecordedAt) === date;
  if (!hasPositionToday) return null;
  const point = [Number(truck.lastLng), Number(truck.lastLat)];
  return { progressM: projectPoint(route.path, point).progressM, samples: [] };
}

async function buildOption({ coloniaId, routeInfo, assignment, home, now, date, speedKmh }) {
  const route = await getRoute(routeInfo.routeId);
  const truck = await truckModel.findById(assignment.truckId);
  const visit = (await visitModel.listForRouteDate(route.id, date)).get(coloniaId);
  const schedule = routeInfo.schedules.find((s) => s.weekday === weekday(now));
  const progress = currentProgress(truck, route, date);
  const speedMps = estimateSpeedMps(progress?.samples, speedKmh);
  const status = displayStatus(truck, { now, hasAssignment: true });

  let coloniaEta;
  if (progress || visit) {
    coloniaEta = colonyEta({
      progressM: progress?.progressM ?? 0,
      speedMps,
      entryProgressM: routeInfo.entryProgressM,
      exitProgressM: routeInfo.exitProgressM,
      visit,
    });
  } else {
    // Assigned but no position yet today: show the scheduled time instead of a guess.
    coloniaEta = {
      status: 'scheduled',
      approxTime: approxTimeFor(schedule.startTime, routeInfo.entryProgressM, speedKmh),
    };
  }
  const homeProgressM = home ? homeProgressFor(route, home.location) : null;
  const hasPosition = Boolean(truck.lastRecordedAt) && Boolean(progress);

  return {
    rank: progress ? etaRank(coloniaEta) : Number.POSITIVE_INFINITY,
    startMinutes: timeToMinutes(schedule.startTime),
    body: {
      state: 'tracking',
      route: {
        id: route.id,
        name: route.name,
        path: route.path,
        colonias: route.colonias.map(({ id, name, position, entryProgressM }) => ({
          id,
          name,
          position,
          entryProgressM,
        })),
      },
      truck: {
        id: truck.id,
        economicNumber: truck.economicNumber,
        displayStatus: status,
        position: hasPosition
          ? {
              lat: Number(truck.lastLat),
              lng: Number(truck.lastLng),
              recordedAt: truck.lastRecordedAt,
              receivedAt: truck.lastReceivedAt,
            }
          : null,
        progressM: progress ? Math.round(progress.progressM) : null,
        avgSpeedMps: Number(speedMps.toFixed(2)),
      },
      eta: {
        colonia: coloniaEta,
        home:
          homeProgressM === null || !progress
            ? null
            : homeEta({ progressM: progress.progressM, speedMps, homeProgressM }),
      },
      etaMayBeInaccurate: status === 'no_signal',
    },
  };
}

/**
 * Snapshot of what a citizen sees for a colonia (GET /colonias/:id/live): no_route,
 * no_service_today (with the next day), no_truck, or tracking. With several routes the same
 * day it picks the one that arrives first, or the earliest one before any truck moves.
 */
export async function getLive(coloniaId, user, now = new Date()) {
  const colonia = await coloniaModel.findById(coloniaId);
  if (!colonia) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa colonia');

  const routes = await routeModel.findRoutesForColonia(coloniaId);
  if (routes.length === 0) return { state: 'no_route' };

  const todayWeekday = weekday(now);
  const routesToday = routes.filter((r) => r.schedules.some((s) => s.weekday === todayWeekday));
  if (routesToday.length === 0) {
    return { state: 'no_service_today', next: await nextService(coloniaId, now, { routes }) };
  }

  const candidates = [];
  for (const routeInfo of routesToday) {
    const assignment = await assignmentModel.findActiveByRoute(routeInfo.routeId);
    if (assignment) candidates.push({ routeInfo, assignment });
  }
  if (candidates.length === 0) return { state: 'no_truck' };

  const address = user?.role === 'citizen' ? await addressModel.findByUser(user.id) : null;
  const home = address?.colonia?.id === coloniaId ? address : null;
  const date = serviceDate(now);
  const speedKmh = await getDefaultSpeedKmh();

  const options = [];
  for (const candidate of candidates) {
    options.push(await buildOption({ ...candidate, coloniaId, home, now, date, speedKmh }));
  }
  options.sort((a, b) => a.rank - b.rank || a.startMinutes - b.startMinutes);
  return options[0].body;
}

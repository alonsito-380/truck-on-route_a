import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point as turfPoint, polygon as turfPolygon } from '@turf/helpers';
import * as assignmentModel from '../../models/assignmentModel.js';
import * as positionModel from '../../models/positionModel.js';
import * as visitModel from '../../models/visitModel.js';
import { emitToRoute } from '../../sockets/emitters.js';
import { serviceDate } from '../../utils/time.js';
import { getDefaultSpeedKmh } from '../settings/appSettings.js';
import { displayStatus } from '../trucks/displayStatus.js';
import { colonyEta } from './etaCalculator.js';
import * as progressTracker from './progressTracker.js';
import { getRoute } from './routeCache.js';
import { estimateSpeedMps } from './speedEstimator.js';

const insideZone = (position, zone) =>
  Boolean(zone) && booleanPointInPolygon(turfPoint(position), turfPolygon(zone.coordinates));

/** Records entering and leaving each colonia of the route (colonia_visits). */
async function updateVisits({ route, truckId, position, progressM, at, date }) {
  for (const colonia of route.colonias) {
    if (insideZone(position, colonia.zone)) {
      await visitModel.markEntered({
        serviceDate: date,
        truckId,
        routeId: route.id,
        coloniaId: colonia.id,
        at,
      });
    } else if (progressM > colonia.exitProgressM) {
      await visitModel.markLeft({
        serviceDate: date,
        routeId: route.id,
        coloniaId: colonia.id,
        at,
      });
    }
  }
}

/**
 * Position pipeline stage (US1): progress on the route, visits, ETA to every colonia and the
 * truck:position event for the route room. The panel event is sent once by the pipeline with
 * the payload left in the context.
 */
export async function etaStage(context) {
  const { truck, position } = context;
  const assignment = await assignmentModel.findActiveByTruck(truck.id);
  context.assignment = assignment;
  if (!assignment) return;
  const route = await getRoute(assignment.routeId);
  if (!route) return;

  const point = [Number(position.lng), Number(position.lat)];
  const at = new Date(position.recordedAt);
  const date = serviceDate(at);
  const { progressM, samples } = progressTracker.update(truck.id, route, point, at);
  const speedMps = estimateSpeedMps(samples, await getDefaultSpeedKmh());

  await positionModel.setProgress(position.id, route.id, progressM);
  await updateVisits({ route, truckId: truck.id, position: point, progressM, at, date });
  const visits = await visitModel.listForRouteDate(route.id, date);

  const etas = route.colonias.map((c) => ({
    coloniaId: c.id,
    ...colonyEta({
      progressM,
      speedMps,
      entryProgressM: c.entryProgressM,
      exitProgressM: c.exitProgressM,
      visit: visits.get(c.id),
    }),
  }));

  const payload = {
    truckId: truck.id,
    routeId: route.id,
    position: {
      lat: Number(position.lat),
      lng: Number(position.lng),
      heading: position.heading ?? null,
      speedKmh: position.speedKmh ?? null,
      recordedAt: at.toISOString(),
    },
    progressM: Math.round(progressM),
    avgSpeedMps: Number(speedMps.toFixed(2)),
    etas,
    displayStatus: displayStatus(
      { ...truck, lastReceivedAt: position.receivedAt },
      { hasAssignment: true },
    ),
  };
  context.route = route;
  context.etas = etas;
  context.progressM = progressM;
  context.payload = payload;
  emitToRoute(route.id, 'truck:position', payload);
}

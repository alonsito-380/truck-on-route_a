import * as routeModel from '../../models/routeModel.js';
import {
  addDaysToDate,
  minutesToTime,
  serviceDate,
  timeToMinutes,
  weekdayOfDate,
} from '../../utils/time.js';
import { getDefaultSpeedKmh } from '../settings/appSettings.js';

const ROUND_TO_MINUTES = 15;

/** Approximate time the truck reaches a colonia: route start + travel to it, rounded to 15 min. */
export function approxTimeFor(startTime, entryProgressM, speedKmh) {
  const travelMinutes = entryProgressM / ((speedKmh * 1000) / 60);
  const minutes = timeToMinutes(startTime) + travelMinutes;
  return minutesToTime(Math.round(minutes / ROUND_TO_MINUTES) * ROUND_TO_MINUTES);
}

/**
 * Next day (from tomorrow, or from today with includeToday) when a route passes through the
 * colonia, with its approximate time: { date: 'YYYY-MM-DD', approxTime: 'HH:mm' } or null.
 */
export async function nextService(coloniaId, now = new Date(), options = {}) {
  const { includeToday = false } = options;
  const routes = options.routes ?? (await routeModel.findRoutesForColonia(coloniaId));
  const speedKmh = await getDefaultSpeedKmh();
  const today = serviceDate(now);

  for (let offset = includeToday ? 0 : 1; offset <= 7; offset += 1) {
    const date = addDaysToDate(today, offset);
    const weekday = weekdayOfDate(date);
    const times = routes.flatMap((route) =>
      route.schedules
        .filter((schedule) => schedule.weekday === weekday)
        .map((schedule) => approxTimeFor(schedule.startTime, route.entryProgressM, speedKmh)),
    );
    if (times.length > 0) return { date, approxTime: times.sort()[0] };
  }
  return null;
}

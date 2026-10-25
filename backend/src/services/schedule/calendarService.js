import * as routeModel from '../../models/routeModel.js';
import { getDefaultSpeedKmh } from '../settings/appSettings.js';
import { approxTimeFor } from './nextServiceService.js';

/**
 * Weekly collection calendar of a colonia (FR-031/032): one entry per weekday, Monday first.
 * When several routes pass on the same day, the earliest one is shown; days without service have
 * approxTime and routeName null.
 */
export async function weekCalendar(coloniaId) {
  const [routes, speedKmh] = await Promise.all([
    routeModel.findRoutesForColonia(coloniaId),
    getDefaultSpeedKmh(),
  ]);

  const days = [];
  for (let weekday = 1; weekday <= 7; weekday += 1) {
    const passes = routes
      .flatMap((route) =>
        route.schedules
          .filter((schedule) => schedule.weekday === weekday)
          .map((schedule) => ({
            approxTime: approxTimeFor(schedule.startTime, route.entryProgressM, speedKmh),
            routeName: route.routeName,
          })),
      )
      .sort((a, b) => a.approxTime.localeCompare(b.approxTime));
    days.push({ weekday, approxTime: null, routeName: null, ...passes[0] });
  }
  return days;
}

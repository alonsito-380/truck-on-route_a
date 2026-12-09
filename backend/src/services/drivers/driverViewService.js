import * as assignmentModel from '../../models/assignmentModel.js';
import * as routeModel from '../../models/routeModel.js';
import * as shiftModel from '../../models/shiftModel.js';
import * as truckModel from '../../models/truckModel.js';
import { addDaysToDate, serviceDate, weekdayOfDate } from '../../utils/time.js';
import { approxTimeFor } from '../schedule/nextServiceService.js';
import { getDefaultSpeedKmh } from '../settings/appSettings.js';
import { displayStatus } from '../trucks/displayStatus.js';
import { todayRun } from './driverActionsService.js';

// Status, truck and route come only from the current assignment (FR-040/041), never from
// driver_shifts: the weekly schedule is only shown and used for reminders (FR-042/043).

/** Current assignment with its truck and route, or null when the driver has none. */
async function loadAssignment(driverId) {
  const assignment = await assignmentModel.findActiveByDriver(driverId);
  if (!assignment) return null;
  const [truck, route] = await Promise.all([
    truckModel.findById(assignment.truckId),
    routeModel.findWithColonias(assignment.routeId),
  ]);
  if (!truck || !route) return null;
  return { assignment, truck, route };
}

const publicTruck = (truck) => ({
  id: truck.id,
  economicNumber: truck.economicNumber,
  plates: truck.plates,
});

function statusOf(current) {
  if (!current) return { status: 'inactive', assignment: null };
  return {
    status: 'active',
    assignment: {
      assignedAt: current.assignment.assignedAt,
      truck: publicTruck(current.truck),
      route: { id: current.route.id, name: current.route.name },
    },
  };
}

/** First day after today when the route operates: { date, startTime } or null. */
function nextServiceDay(schedules, today) {
  for (let offset = 1; offset <= 7; offset += 1) {
    const date = addDaysToDate(today, offset);
    const schedule = schedules.find((s) => s.weekday === weekdayOfDate(date));
    if (schedule) return { date, startTime: schedule.startTime };
  }
  return null;
}

/** Truck of the "Hoy" screen with its status (GPS of the truck only, as on the monitor). */
const todayTruck = (truck, now) => ({
  ...publicTruck(truck),
  displayStatus: displayStatus(truck, { now, hasAssignment: true }),
  lastReceivedAt: truck.lastReceivedAt ?? null,
});

async function todayOf(current, now) {
  if (!current) return null;
  const { route, assignment } = current;
  const truck = todayTruck(current.truck, now);
  const today = serviceDate(now);
  const schedules = await routeModel.findSchedules(route.id);
  const schedule = schedules.find((s) => s.weekday === weekdayOfDate(today));
  if (!schedule) {
    return {
      serviceToday: false,
      route: { id: route.id, name: route.name },
      truck,
      next: nextServiceDay(schedules, today),
    };
  }
  const speedKmh = await getDefaultSpeedKmh();
  return {
    serviceToday: true,
    assignedAt: assignment.assignedAt,
    route: {
      id: route.id,
      name: route.name,
      path: route.path,
      colonias: route.colonias.map((c) => ({
        id: c.id,
        name: c.name,
        position: c.position,
        approxTime: approxTimeFor(schedule.startTime, c.entryProgressM, speedKmh),
      })),
    },
    shift: { startTime: schedule.startTime, endTime: schedule.endTime },
    truck,
    run: await todayRun(assignment.id, now),
  };
}

async function scheduleOf(driverId) {
  const shifts = await shiftModel.listByDriver(driverId);
  const days = [];
  for (let weekday = 1; weekday <= 7; weekday += 1) {
    const shift = shifts.find((s) => s.weekday === weekday);
    days.push(
      shift
        ? {
            weekday,
            works: true,
            startTime: shift.startTime,
            route: shift.route,
            truck: shift.truck,
          }
        : { weekday, works: false },
    );
  }
  return { days };
}

export async function getStatus(driverId) {
  return statusOf(await loadAssignment(driverId));
}

export async function getToday(driverId, now = new Date()) {
  return todayOf(await loadAssignment(driverId), now);
}

export function getSchedule(driverId) {
  return scheduleOf(driverId);
}

/** [west, south, east, north] around every route path, or null without routes. */
export function boundingBox(routes) {
  const points = routes.flatMap((route) => route.path?.coordinates ?? []);
  if (points.length === 0) return null;
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

/** Everything the phone keeps to work without a connection (FR-046). */
export async function getOfflineBundle(driverId, now = new Date()) {
  const current = await loadAssignment(driverId);
  const [today, schedule] = await Promise.all([todayOf(current, now), scheduleOf(driverId)]);

  const routeIds = new Set(schedule.days.filter((d) => d.works).map((d) => d.route.id));
  if (current) routeIds.delete(current.route.id);
  const others = await Promise.all([...routeIds].map((id) => routeModel.findWithColonias(id)));
  const routes = [current?.route, ...others].filter(Boolean).map((route) => ({
    id: route.id,
    name: route.name,
    path: route.path,
    colonias: route.colonias.map(({ id, name, position }) => ({ id, name, position })),
  }));

  return {
    generatedAt: now.toISOString(),
    status: statusOf(current),
    today,
    schedule,
    routes,
    bbox: boundingBox(routes),
  };
}

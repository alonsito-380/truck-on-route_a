import { withTransaction } from '../../config/db.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as assignmentModel from '../../models/assignmentModel.js';
import * as driverReportModel from '../../models/driverReportModel.js';
import * as routeModel from '../../models/routeModel.js';
import * as routeRunModel from '../../models/routeRunModel.js';
import { emitToAdmins } from '../../sockets/emitters.js';
import { isDuplicateKey } from '../../utils/sql.js';
import { serviceDate, weekdayOfDate } from '../../utils/time.js';
import { record } from '../audit/auditService.js';

// What the driver does from the "Hoy" screen: start and finish today's route, and report a
// problem to the panel. The truck's position always comes from its GPS, never from the phone.

const noAssignment = () =>
  new AppError(409, 'NO_ASSIGNMENT', 'No tienes una ruta asignada en este momento');

async function currentAssignment(driverId) {
  const assignment = await assignmentModel.findActiveByDriver(driverId);
  if (!assignment) throw noAssignment();
  return assignment;
}

const publicRun = (run) =>
  run ? { startedAt: run.startedAt, finishedAt: run.finishedAt ?? null } : null;

/** Today's run of the driver's current assignment: { startedAt, finishedAt } or null. */
export async function todayRun(assignmentId, now = new Date()) {
  return publicRun(await routeRunModel.findByAssignmentAndDate(assignmentId, serviceDate(now)));
}

/** "Iniciar ruta": only on a day the route operates, once per day. */
export async function startRoute(driverId, now = new Date()) {
  const assignment = await currentAssignment(driverId);
  const today = serviceDate(now);
  const schedules = await routeModel.findSchedules(assignment.routeId);
  if (!schedules.some((s) => s.weekday === weekdayOfDate(today))) {
    throw new AppError(422, 'BUSINESS_RULE', 'Hoy no hay recolección en tu ruta');
  }
  const existing = await routeRunModel.findByAssignmentAndDate(assignment.id, today);
  if (existing) {
    throw new AppError(
      409,
      'CONFLICT',
      existing.finishedAt ? 'Ya terminaste la ruta de hoy' : 'Ya iniciaste la ruta de hoy',
    );
  }
  try {
    await routeRunModel.insert({ assignment, serviceDate: today, startedAt: now });
  } catch (error) {
    if (isDuplicateKey(error)) throw new AppError(409, 'CONFLICT', 'Ya iniciaste la ruta de hoy');
    throw error;
  }
  const run = await todayRun(assignment.id, now);
  emitToAdmins('route:run', { truckId: assignment.truckId, routeId: assignment.routeId, run });
  return run;
}

/** "Terminar ruta": closes today's run. */
export async function finishRoute(driverId, now = new Date()) {
  const assignment = await currentAssignment(driverId);
  const run = await routeRunModel.findByAssignmentAndDate(assignment.id, serviceDate(now));
  if (!run) throw new AppError(409, 'CONFLICT', 'Primero inicia la ruta de hoy');
  if (run.finishedAt) throw new AppError(409, 'CONFLICT', 'Ya terminaste la ruta de hoy');
  await routeRunModel.finish(run.id, now);
  const updated = await todayRun(assignment.id, now);
  emitToAdmins('route:run', {
    truckId: assignment.truckId,
    routeId: assignment.routeId,
    run: updated,
  });
  return updated;
}

/** "Reportar un problema": saved with the current truck and route, and pushed to the panel. */
export async function createReport(driverId, { kind, comment }) {
  const assignment = await assignmentModel.findActiveByDriver(driverId);
  const id = await driverReportModel.insert({
    driverId,
    truckId: assignment?.truckId,
    routeId: assignment?.routeId,
    kind,
    comment: comment?.trim() || null,
  });
  const report = await driverReportModel.findById(id);
  emitToAdmins('report:new', report);
  return report;
}

/** The admin marks a report as attended. */
export async function resolveReport(reportId, adminId, now = new Date()) {
  const report = await driverReportModel.findById(reportId);
  if (!report) throw new AppError(404, 'NOT_FOUND', 'No encontramos ese reporte');
  if (report.resolvedAt) return report;
  await withTransaction(async (conn) => {
    await driverReportModel.resolve(conn, reportId, adminId, now);
    await record(conn, {
      userId: adminId,
      action: 'report.resolve',
      entityType: 'driver_report',
      entityId: reportId,
      details: { kind: report.kind },
    });
  });
  const resolved = await driverReportModel.findById(reportId);
  emitToAdmins('report:resolved', { id: reportId });
  return resolved;
}

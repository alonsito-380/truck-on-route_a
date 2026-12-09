import * as driverActionsService from '../services/drivers/driverActionsService.js';
import * as driverViewService from '../services/drivers/driverViewService.js';

export async function status(req, res) {
  return res.json(await driverViewService.getStatus(req.user.id));
}

export async function today(req, res) {
  return res.json(await driverViewService.getToday(req.user.id));
}

export async function schedule(req, res) {
  return res.json(await driverViewService.getSchedule(req.user.id));
}

export async function offline(req, res) {
  return res.json(await driverViewService.getOfflineBundle(req.user.id));
}

/** POST /driver/me/route/start ("Iniciar ruta"). */
export async function startRoute(req, res) {
  return res.json(await driverActionsService.startRoute(req.user.id));
}

/** POST /driver/me/route/finish ("Terminar ruta"). */
export async function finishRoute(req, res) {
  return res.json(await driverActionsService.finishRoute(req.user.id));
}

/** POST /driver/me/reports ("Reportar un problema"): reaches the panel at once. */
export async function createReport(req, res) {
  return res.status(201).json(await driverActionsService.createReport(req.user.id, req.valid.body));
}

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

import * as driverReportModel from '../../models/driverReportModel.js';
import { resolveReport } from '../../services/drivers/driverActionsService.js';

/** GET /admin/reports?status=open|all: problems reported by the drivers, newest first. */
export async function list(req, res) {
  const open = req.valid.query.status !== 'all';
  return res.json({ items: await driverReportModel.list({ open }) });
}

/** POST /admin/reports/:id/resolve: the admin marks the report as attended. */
export async function resolve(req, res) {
  return res.json(await resolveReport(req.valid.params.id, req.user.id));
}

import * as shiftModel from '../../models/shiftModel.js';
import { findDriverOrFail, replaceShifts } from '../../services/drivers/shiftService.js';

export async function list(req, res) {
  const { id } = req.valid.params;
  await findDriverOrFail(id);
  return res.json({ shifts: await shiftModel.listByDriver(id), warnings: [] });
}

/** Saves the week even when a shift disagrees with an assignment, and returns the warnings. */
export async function replace(req, res) {
  return res.json(await replaceShifts(req.valid.params.id, req.valid.body.shifts, req.user.id));
}

import * as auditLogModel from '../../models/auditLogModel.js';

export async function list(req, res) {
  const { page, pageSize } = req.valid.query;
  const { items, total } = await auditLogModel.list(req.valid.query);
  return res.json({ items, page, pageSize, total });
}

export async function actions(_req, res) {
  return res.json(await auditLogModel.listActions());
}

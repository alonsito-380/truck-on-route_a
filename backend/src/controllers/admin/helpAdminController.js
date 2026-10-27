import { withTransaction } from '../../config/db.js';
import { AppError } from '../../middlewares/errorHandler.js';
import * as helpModel from '../../models/helpModel.js';
import { record } from '../../services/audit/auditService.js';

async function findOrFail(id) {
  const faq = await helpModel.findFaq(id);
  if (!faq) throw new AppError(404, 'NOT_FOUND', 'No encontramos esa pregunta');
  return faq;
}

export async function listFaqs(_req, res) {
  return res.json(await helpModel.listFaqs({ all: true }));
}

export async function createFaq(req, res) {
  const id = await withTransaction(async (conn) => {
    const faqId = await helpModel.insertFaq(conn, req.valid.body);
    await record(conn, {
      userId: req.user.id,
      action: 'faq.create',
      entityType: 'faq',
      entityId: faqId,
      details: { position: req.valid.body.position, isPublished: req.valid.body.isPublished },
    });
    return faqId;
  });
  return res.status(201).json(await helpModel.findFaq(id));
}

export async function updateFaq(req, res) {
  const { id } = req.valid.params;
  await findOrFail(id);
  await withTransaction(async (conn) => {
    await helpModel.updateFaq(conn, id, req.valid.body);
    await record(conn, {
      userId: req.user.id,
      action: 'faq.update',
      entityType: 'faq',
      entityId: id,
      details: { fields: Object.keys(req.valid.body) },
    });
  });
  return res.json(await helpModel.findFaq(id));
}

export async function deleteFaq(req, res) {
  const { id } = req.valid.params;
  await findOrFail(id);
  await withTransaction(async (conn) => {
    await helpModel.deleteFaq(conn, id);
    await record(conn, {
      userId: req.user.id,
      action: 'faq.delete',
      entityType: 'faq',
      entityId: id,
    });
  });
  return res.status(204).end();
}

export async function getContact(_req, res) {
  return res.json(await helpModel.findContact());
}

/** The service's public phone and email: not personal data, but kept out of the audit anyway. */
export async function putContact(req, res) {
  await withTransaction(async (conn) => {
    await helpModel.saveContact(conn, req.valid.body);
    await record(conn, { userId: req.user.id, action: 'contact.update', entityType: 'contact' });
  });
  return res.json(await helpModel.findContact());
}

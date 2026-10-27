import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/config/db.js', () => ({
  withTransaction: vi.fn(async (fn) => fn('conn')),
}));
vi.mock('../../../../src/models/helpModel.js', () => ({
  listFaqs: vi.fn(),
  findFaq: vi.fn(),
  insertFaq: vi.fn(),
  updateFaq: vi.fn(),
  deleteFaq: vi.fn(),
  findContact: vi.fn(),
  saveContact: vi.fn(),
}));
vi.mock('../../../../src/services/audit/auditService.js', () => ({ record: vi.fn() }));

const helpModel = await import('../../../../src/models/helpModel.js');
const { record } = await import('../../../../src/services/audit/auditService.js');
const controller = await import('../../../../src/controllers/admin/helpAdminController.js');

function mockRes() {
  const res = {};
  res.json = vi.fn(() => res);
  res.status = vi.fn(() => res);
  res.end = vi.fn(() => res);
  return res;
}

const admin = { id: 1, role: 'admin' };
const faq = { id: 5, question: '¿Qué días?', answer: 'Lunes', position: 0, isPublished: true };

describe('helpAdminController', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists every FAQ, hidden ones too', async () => {
    helpModel.listFaqs.mockResolvedValue([faq]);
    const res = mockRes();
    await controller.listFaqs({}, res);
    expect(helpModel.listFaqs).toHaveBeenCalledWith({ all: true });
    expect(res.json).toHaveBeenCalledWith([faq]);
  });

  it('creates a FAQ and audits it', async () => {
    helpModel.insertFaq.mockResolvedValue(5);
    helpModel.findFaq.mockResolvedValue(faq);
    const res = mockRes();
    const body = { question: '¿Qué días?', answer: 'Lunes', position: 0, isPublished: true };
    await controller.createFaq({ user: admin, valid: { body } }, res);
    expect(helpModel.insertFaq).toHaveBeenCalledWith('conn', body);
    expect(record).toHaveBeenCalledWith(
      'conn',
      expect.objectContaining({ userId: 1, action: 'faq.create', entityId: 5 }),
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('updates (publish/hide) and audits the changed fields', async () => {
    helpModel.findFaq.mockResolvedValue(faq);
    const res = mockRes();
    await controller.updateFaq(
      { user: admin, valid: { params: { id: 5 }, body: { isPublished: false } } },
      res,
    );
    expect(helpModel.updateFaq).toHaveBeenCalledWith('conn', 5, { isPublished: false });
    expect(record).toHaveBeenCalledWith(
      'conn',
      expect.objectContaining({ action: 'faq.update', details: { fields: ['isPublished'] } }),
    );
  });

  it('answers 404 for an unknown FAQ', async () => {
    helpModel.findFaq.mockResolvedValue(null);
    await expect(
      controller.deleteFaq({ user: admin, valid: { params: { id: 9 } } }, mockRes()),
    ).rejects.toMatchObject({ status: 404 });
    expect(helpModel.deleteFaq).not.toHaveBeenCalled();
  });

  it('deletes a FAQ and audits it', async () => {
    helpModel.findFaq.mockResolvedValue(faq);
    const res = mockRes();
    await controller.deleteFaq({ user: admin, valid: { params: { id: 5 } } }, res);
    expect(helpModel.deleteFaq).toHaveBeenCalledWith('conn', 5);
    expect(record).toHaveBeenCalledWith('conn', expect.objectContaining({ action: 'faq.delete' }));
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it('saves the contact info with an audit row without the data itself', async () => {
    const body = { phone: '+525512345678', email: 'limpia@municipio.mx', officeHours: '8 a 15' };
    helpModel.findContact.mockResolvedValue(body);
    const res = mockRes();
    await controller.putContact({ user: admin, valid: { body } }, res);
    expect(helpModel.saveContact).toHaveBeenCalledWith('conn', body);
    expect(record.mock.calls[0][1]).toEqual({
      userId: 1,
      action: 'contact.update',
      entityType: 'contact',
    });
    expect(res.json).toHaveBeenCalledWith(body);
  });
});

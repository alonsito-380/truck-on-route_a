import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/helpModel.js', () => ({
  listFaqs: vi.fn(),
  findContact: vi.fn(),
}));

const helpModel = await import('../../../src/models/helpModel.js');
const controller = await import('../../../src/controllers/helpController.js');

function mockRes() {
  const res = {};
  res.json = vi.fn(() => res);
  return res;
}

describe('helpController', () => {
  beforeEach(() => vi.clearAllMocks());

  it('faqs returns the published ones without panel fields', async () => {
    helpModel.listFaqs.mockResolvedValue([
      { id: 1, question: '¿Qué días pasa?', answer: 'Lunes', position: 0, isPublished: true },
    ]);
    const res = mockRes();
    await controller.faqs({}, res);
    expect(helpModel.listFaqs).toHaveBeenCalledWith();
    expect(res.json).toHaveBeenCalledWith([
      { id: 1, question: '¿Qué días pasa?', answer: 'Lunes', position: 0 },
    ]);
  });

  it('contact returns the phone and email of the service', async () => {
    helpModel.findContact.mockResolvedValue({ phone: '+525512345678', email: 'limpia@mx' });
    const res = mockRes();
    await controller.contact({}, res);
    expect(res.json).toHaveBeenCalledWith({ phone: '+525512345678', email: 'limpia@mx' });
  });
});

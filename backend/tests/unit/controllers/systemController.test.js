import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/config/db.js', () => ({ execute: vi.fn() }));

const { execute } = await import('../../../src/config/db.js');
const controller = await import('../../../src/controllers/systemController.js');

function mockRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

describe('systemController', () => {
  beforeEach(() => vi.resetAllMocks());

  it('healthz answers 200 when the database responds', async () => {
    execute.mockResolvedValue([{ 1: 1 }]);
    const res = mockRes();
    await controller.healthz({}, res);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ status: 'ok', db: 'ok' });
  });

  it('healthz answers 503 when the database is down', async () => {
    execute.mockRejectedValue(new Error('ECONNREFUSED'));
    const res = mockRes();
    await controller.healthz({}, res);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ status: 'error', db: 'down' });
  });

  it('publicConfig exposes both map styles', () => {
    const res = mockRes();
    controller.publicConfig({}, res);
    const body = res.json.mock.calls[0][0];
    expect(body.mapStyleUrl).toMatch(/^https:/);
    expect(body.mapStyleDarkUrl).toMatch(/^https:/);
    expect(body.privacyNoticeVersion).toBeTruthy();
  });
});

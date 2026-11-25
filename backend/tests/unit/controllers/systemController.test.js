import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/config/db.js', () => ({ execute: vi.fn() }));
vi.mock('../../../src/jobs/index.js', () => ({ lastJobRun: vi.fn() }));

const { execute } = await import('../../../src/config/db.js');
const { lastJobRun } = await import('../../../src/jobs/index.js');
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

  it('readyz answers 200 when the database responds and the jobs ran recently', async () => {
    const now = new Date('2026-10-27T12:00:00Z');
    execute.mockResolvedValue([{ 1: 1 }]);
    lastJobRun.mockReturnValue(new Date('2026-10-27T11:59:30Z'));
    const res = mockRes();
    await controller.readyz({}, res, now);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ status: 'ok', db: 'ok', jobs: 'ok' });
  });

  it('readyz answers 503 when the jobs have not run for 2 minutes', async () => {
    const now = new Date('2026-10-27T12:00:00Z');
    execute.mockResolvedValue([{ 1: 1 }]);
    lastJobRun.mockReturnValue(new Date('2026-10-27T11:57:59Z'));
    const res = mockRes();
    await controller.readyz({}, res, now);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ status: 'error', db: 'ok', jobs: 'stale' });
  });

  it('readyz answers 503 when the jobs never ran or the database is down', async () => {
    execute.mockRejectedValue(new Error('ECONNREFUSED'));
    lastJobRun.mockReturnValue(null);
    const res = mockRes();
    await controller.readyz({}, res);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ status: 'error', db: 'down', jobs: 'stale' });
  });

  it('publicConfig exposes both map styles', () => {
    const res = mockRes();
    controller.publicConfig({}, res);
    const body = res.json.mock.calls[0][0];
    expect(body.mapStyleUrl).toMatch(/^https:/);
    expect(body.mapStyleDarkUrl).toMatch(/^https:/);
    expect(body.mapView.center).toEqual({ lat: 20.1767, lng: -98.0525 });
    expect(body.mapView.zoom).toBe(14);
    expect(body.mapView.maxBounds).toHaveLength(2);
    expect(body.mapSatellite.tilesUrl).toContain('{z}');
    expect(body.privacyNoticeVersion).toBeTruthy();
  });
});

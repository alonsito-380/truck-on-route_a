import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/config/db.js', () => ({
  withTransaction: vi.fn((fn) => fn('conn')),
  // Duplicate check: nothing stored yet.
  execute: vi.fn(async () => []),
}));
vi.mock('../../../src/models/positionModel.js', () => ({
  insertBatch: vi.fn(async (_conn, rows) => rows.map((row, i) => ({ ...row, id: i + 1 }))),
}));
vi.mock('../../../src/models/truckModel.js', () => ({ updateLastPositionIfNewer: vi.fn() }));
vi.mock('../../../src/models/gpsDeviceModel.js', () => ({ touchLastSeen: vi.fn() }));
vi.mock('../../../src/services/gps/positionPipeline.js', () => ({
  processPositions: vi.fn(async () => {}),
}));

const truckModel = await import('../../../src/models/truckModel.js');
const { processPositions } = await import('../../../src/services/gps/positionPipeline.js');
const { receivePositions } = await import('../../../src/controllers/gpsController.js');

function mockRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

const request = (positions, lastRecordedAt = null) => ({
  truck: { id: 7, status: 'active', lastRecordedAt },
  device: { id: 3 },
  valid: { body: positions },
});

const at = (iso) => ({ lat: 19.4, lng: -99.1, recordedAt: iso });

describe('gpsController.receivePositions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('answers 202 with the accepted count and runs the pipeline', async () => {
    const res = mockRes();
    await receivePositions(request([at('2026-10-23T15:00:05Z'), at('2026-10-23T15:00:00Z')]), res);
    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith({ accepted: 2, ignoredStale: 0 });
    // The newest position becomes the truck's last position.
    const newest = truckModel.updateLastPositionIfNewer.mock.calls[0][1];
    expect(newest.recordedAt.toISOString()).toBe('2026-10-23T15:00:05.000Z');
    // Oldest first through the pipeline.
    const processed = processPositions.mock.calls[0][1].map((p) => p.recordedAt.toISOString());
    expect(processed).toEqual(['2026-10-23T15:00:00.000Z', '2026-10-23T15:00:05.000Z']);
  });

  it('counts positions older than the last one as ignoredStale and skips them in the pipeline', async () => {
    const res = mockRes();
    const last = new Date('2026-10-23T15:00:10Z');
    await receivePositions(
      request([at('2026-10-23T15:00:05Z'), at('2026-10-23T15:00:20Z')], last),
      res,
    );
    expect(res.json).toHaveBeenCalledWith({ accepted: 2, ignoredStale: 1 });
    expect(processPositions.mock.calls[0][1]).toHaveLength(1);
  });

  it('does not run the pipeline when every position is stale', async () => {
    const res = mockRes();
    const last = new Date('2026-10-23T16:00:00Z');
    await receivePositions(request([at('2026-10-23T15:00:05Z')], last), res);
    expect(res.json).toHaveBeenCalledWith({ accepted: 1, ignoredStale: 1 });
    expect(processPositions).not.toHaveBeenCalled();
  });
});

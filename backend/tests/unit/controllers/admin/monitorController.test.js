import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/models/truckModel.js', () => ({ listForMonitor: vi.fn() }));

const truckModel = await import('../../../../src/models/truckModel.js');
const controller = await import('../../../../src/controllers/admin/monitorController.js');

describe('admin monitorController', () => {
  it('returns every truck with its shown status and last position', async () => {
    const now = new Date();
    truckModel.listForMonitor.mockResolvedValue([
      {
        id: 7,
        economicNumber: 'ECO-7',
        status: 'active',
        lastLat: 19.4,
        lastLng: -99.1,
        lastSpeedKmh: 12,
        lastRecordedAt: now,
        lastReceivedAt: now,
        route: { id: 3, name: 'Ruta 3' },
        driver: { id: 12, fullName: 'Juan' },
      },
      { id: 8, economicNumber: 'ECO-8', status: 'maintenance', lastLat: null, route: null },
    ]);
    const res = { json: vi.fn() };
    await controller.trucks({}, res);
    const [onRoute, broken] = res.json.mock.calls[0][0];
    expect(onRoute).toMatchObject({
      id: 7,
      displayStatus: 'on_route',
      position: { lat: 19.4, lng: -99.1, speedKmh: 12 },
      route: { id: 3, name: 'Ruta 3' },
    });
    expect(broken).toMatchObject({ id: 8, displayStatus: 'out_of_service', position: null });
  });
});

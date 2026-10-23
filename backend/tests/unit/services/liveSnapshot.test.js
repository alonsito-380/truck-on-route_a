import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/coloniaModel.js', () => ({ findById: vi.fn() }));
vi.mock('../../../src/models/routeModel.js', () => ({ findRoutesForColonia: vi.fn() }));
vi.mock('../../../src/models/assignmentModel.js', () => ({ findActiveByRoute: vi.fn() }));
vi.mock('../../../src/models/truckModel.js', () => ({ findById: vi.fn() }));
vi.mock('../../../src/models/visitModel.js', () => ({
  listForRouteDate: vi.fn(async () => new Map()),
}));
vi.mock('../../../src/models/addressModel.js', () => ({ findByUser: vi.fn(async () => null) }));
vi.mock('../../../src/services/settings/appSettings.js', () => ({
  getDefaultSpeedKmh: vi.fn(async () => 18),
}));
vi.mock('../../../src/services/eta/routeCache.js', () => ({ getRoute: vi.fn() }));

const coloniaModel = await import('../../../src/models/coloniaModel.js');
const routeModel = await import('../../../src/models/routeModel.js');
const assignmentModel = await import('../../../src/models/assignmentModel.js');
const truckModel = await import('../../../src/models/truckModel.js');
const addressModel = await import('../../../src/models/addressModel.js');
const { getRoute } = await import('../../../src/services/eta/routeCache.js');
const tracker = await import('../../../src/services/eta/progressTracker.js');
const { getLive } = await import('../../../src/services/colonias/liveSnapshotService.js');

// Thursday 2026-10-22, 09:00 in Mexico City (15:00 UTC).
const now = new Date('2026-10-22T15:00:00Z');
const THURSDAY = 4;
const path = {
  type: 'LineString',
  coordinates: [
    [-99.0, 19.0],
    [-98.99, 19.0],
  ],
};

const routeInfo = (routeId, weekdays, startTime = '07:00', entryProgressM = 600) => ({
  routeId,
  routeName: `Ruta ${routeId}`,
  entryProgressM,
  exitProgressM: entryProgressM + 200,
  schedules: weekdays.map((weekday, i) => ({
    id: routeId * 10 + i,
    weekday,
    startTime,
    endTime: '13:00',
  })),
});

const route = (id) => ({
  id,
  name: `Ruta ${id}`,
  path,
  colonias: [{ id: 5, name: 'Centro', position: 1, entryProgressM: 600, exitProgressM: 800 }],
});

const truck = (id, overrides = {}) => ({
  id,
  economicNumber: `R-0${id}`,
  status: 'active',
  lastLat: 19.0,
  lastLng: -99.0,
  lastRecordedAt: new Date(now.getTime() - 30 * 1000),
  lastReceivedAt: new Date(now.getTime() - 30 * 1000),
  ...overrides,
});

describe('liveSnapshotService.getLive', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tracker.resetAll();
    coloniaModel.findById.mockResolvedValue({ id: 5, name: 'Centro' });
    getRoute.mockImplementation(async (id) => route(id));
  });

  it('answers 404 for an unknown colonia', async () => {
    coloniaModel.findById.mockResolvedValue(null);
    await expect(getLive(99, null, now)).rejects.toMatchObject({ status: 404 });
  });

  it('is no_route when no route covers the colonia', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([]);
    expect(await getLive(5, null, now)).toEqual({ state: 'no_route' });
  });

  it('is no_service_today with the next day and approximate time', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([routeInfo(1, [6], '07:00', 600)]);
    const live = await getLive(5, null, now);
    // Saturday; 600 m at 18 km/h = 2 min after 07:00, rounded to 15 min.
    expect(live).toEqual({
      state: 'no_service_today',
      next: { date: '2026-10-24', approxTime: '07:00' },
    });
  });

  it("is no_truck when today's route has no truck assigned", async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([routeInfo(1, [THURSDAY])]);
    assignmentModel.findActiveByRoute.mockResolvedValue(null);
    expect(await getLive(5, null, now)).toEqual({ state: 'no_truck' });
  });

  it('tracks the truck and computes the ETA to the colonia', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([routeInfo(1, [THURSDAY])]);
    assignmentModel.findActiveByRoute.mockResolvedValue({ routeId: 1, truckId: 7 });
    truckModel.findById.mockResolvedValue(truck(7));
    const live = await getLive(5, null, now);
    expect(live.state).toBe('tracking');
    expect(live.truck).toMatchObject({ id: 7, displayStatus: 'on_route', progressM: 0 });
    // 600 m at the default 18 km/h (5 m/s) = 120 s.
    expect(live.eta.colonia).toEqual({ status: 'approaching', etaSeconds: 120 });
    expect(live.etaMayBeInaccurate).toBe(false);
  });

  it('flags the ETA as inaccurate when the truck has no signal', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([routeInfo(1, [THURSDAY])]);
    assignmentModel.findActiveByRoute.mockResolvedValue({ routeId: 1, truckId: 7 });
    const stale = new Date(now.getTime() - 6 * 60 * 1000);
    truckModel.findById.mockResolvedValue(
      truck(7, { lastRecordedAt: stale, lastReceivedAt: stale }),
    );
    const live = await getLive(5, null, now);
    expect(live.truck.displayStatus).toBe('no_signal');
    expect(live.etaMayBeInaccurate).toBe(true);
  });

  it('shows the scheduled time while the assigned truck has not sent positions today', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([routeInfo(1, [THURSDAY], '10:00', 600)]);
    assignmentModel.findActiveByRoute.mockResolvedValue({ routeId: 1, truckId: 7 });
    truckModel.findById.mockResolvedValue(truck(7, { lastRecordedAt: null, lastReceivedAt: null }));
    const live = await getLive(5, null, now);
    expect(live.eta.colonia).toEqual({ status: 'scheduled', approxTime: '10:00' });
    expect(live.truck.position).toBeNull();
  });

  it('with two routes the same day picks the one that arrives first', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([
      routeInfo(1, [THURSDAY], '07:00', 600),
      routeInfo(2, [THURSDAY], '08:00', 600),
    ]);
    assignmentModel.findActiveByRoute.mockImplementation(async (routeId) => ({
      routeId,
      truckId: routeId,
    }));
    truckModel.findById.mockImplementation(async (id) => truck(id));
    // Truck 2 is already 500 m along its route; truck 1 is at the start.
    tracker.update(2, route(2), [-98.99525, 19.0], new Date(now.getTime() - 10 * 1000));
    const live = await getLive(5, null, now);
    expect(live.route.id).toBe(2);
  });

  it('adds the home ETA when the citizen lives in that colonia', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([routeInfo(1, [THURSDAY])]);
    assignmentModel.findActiveByRoute.mockResolvedValue({ routeId: 1, truckId: 7 });
    truckModel.findById.mockResolvedValue(truck(7));
    addressModel.findByUser.mockResolvedValue({
      location: { type: 'Point', coordinates: [-98.995, 19.0005] },
      colonia: { id: 5, name: 'Centro' },
    });
    const live = await getLive(5, { id: 3, role: 'citizen' }, now);
    expect(live.eta.home.status).toBe('approaching');
    expect(live.eta.home.homeProgressM).toBeCloseTo(526, -1);
  });
});

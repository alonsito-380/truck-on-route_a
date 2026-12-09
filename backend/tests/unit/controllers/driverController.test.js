import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/assignmentModel.js', () => ({ findActiveByDriver: vi.fn() }));
vi.mock('../../../src/models/truckModel.js', () => ({ findById: vi.fn() }));
vi.mock('../../../src/models/routeModel.js', () => ({
  findWithColonias: vi.fn(),
  findSchedules: vi.fn(),
}));
vi.mock('../../../src/models/shiftModel.js', () => ({ listByDriver: vi.fn() }));
vi.mock('../../../src/services/settings/appSettings.js', () => ({
  getDefaultSpeedKmh: vi.fn(async () => 12),
}));

const assignmentModel = await import('../../../src/models/assignmentModel.js');
const truckModel = await import('../../../src/models/truckModel.js');
const routeModel = await import('../../../src/models/routeModel.js');
const shiftModel = await import('../../../src/models/shiftModel.js');
const controller = await import('../../../src/controllers/driverController.js');

function mockRes() {
  const res = {};
  res.json = vi.fn(() => res);
  return res;
}

const req = { user: { id: 7, role: 'driver' } };
const route = {
  id: 3,
  name: 'Ruta 3',
  path: {
    type: 'LineString',
    coordinates: [
      [-99, 19],
      [-98.99, 19.01],
    ],
  },
  colonias: [
    { id: 1, name: 'Centro', position: 1, entryProgressM: 0, exitProgressM: 400 },
    { id: 2, name: 'La Loma', position: 2, entryProgressM: 3000, exitProgressM: 3500 },
  ],
};
const truck = { id: 5, economicNumber: 'T-05', plates: 'ABC-123', status: 'active' };

function withAssignment() {
  assignmentModel.findActiveByDriver.mockResolvedValue({
    id: 1,
    routeId: 3,
    truckId: 5,
    driverId: 7,
    assignedAt: '2026-10-20T12:00:00.000Z',
  });
  truckModel.findById.mockResolvedValue(truck);
  routeModel.findWithColonias.mockResolvedValue(route);
}

describe('driverController', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    // Monday 2026-10-19, 10:00 in Mexico City.
    vi.setSystemTime(new Date('2026-10-19T16:00:00Z'));
    shiftModel.listByDriver.mockResolvedValue([]);
  });

  it('status is active with the truck and route of the current assignment', async () => {
    withAssignment();
    const res = mockRes();
    await controller.status(req, res);
    expect(assignmentModel.findActiveByDriver).toHaveBeenCalledWith(7);
    expect(res.json).toHaveBeenCalledWith({
      status: 'active',
      assignment: {
        assignedAt: '2026-10-20T12:00:00.000Z',
        truck: { id: 5, economicNumber: 'T-05', plates: 'ABC-123' },
        route: { id: 3, name: 'Ruta 3' },
      },
    });
  });

  it('status is inactive without an assignment, even with weekly shifts', async () => {
    assignmentModel.findActiveByDriver.mockResolvedValue(null);
    shiftModel.listByDriver.mockResolvedValue([
      { weekday: 1, startTime: '06:00', route: { id: 3, name: 'Ruta 3' }, truck: { id: 5 } },
    ]);
    const res = mockRes();
    await controller.status(req, res);
    expect(res.json).toHaveBeenCalledWith({ status: 'inactive', assignment: null });
  });

  it('today is null without a route', async () => {
    assignmentModel.findActiveByDriver.mockResolvedValue(null);
    const res = mockRes();
    await controller.today(req, res);
    expect(res.json).toHaveBeenCalledWith(null);
  });

  it('today lists the colonias in order with their approximate time', async () => {
    withAssignment();
    routeModel.findSchedules.mockResolvedValue([
      { id: 9, weekday: 1, startTime: '06:00', endTime: '10:00' },
    ]);
    const res = mockRes();
    await controller.today(req, res);
    const body = res.json.mock.calls[0][0];
    expect(body.serviceToday).toBe(true);
    expect(body.shift).toEqual({ startTime: '06:00', endTime: '10:00' });
    // 3 km at 12 km/h = 15 min.
    expect(body.route.colonias.map((c) => [c.name, c.approxTime])).toEqual([
      ['Centro', '06:00'],
      ['La Loma', '06:15'],
    ]);
  });

  it('today without service gives the next day the route operates', async () => {
    withAssignment();
    routeModel.findSchedules.mockResolvedValue([
      { id: 9, weekday: 3, startTime: '07:00', endTime: '11:00' },
    ]);
    const res = mockRes();
    await controller.today(req, res);
    expect(res.json).toHaveBeenCalledWith({
      serviceToday: false,
      route: { id: 3, name: 'Ruta 3' },
      truck: {
        id: 5,
        economicNumber: 'T-05',
        plates: 'ABC-123',
        displayStatus: 'no_signal',
        lastReceivedAt: null,
      },
      next: { date: '2026-10-21', startTime: '07:00' },
    });
  });

  it('schedule has the seven days, Monday first', async () => {
    shiftModel.listByDriver.mockResolvedValue([
      {
        weekday: 2,
        startTime: '06:00',
        route: { id: 3, name: 'Ruta 3' },
        truck: { id: 5, economicNumber: 'T-05' },
      },
    ]);
    const res = mockRes();
    await controller.schedule(req, res);
    const { days } = res.json.mock.calls[0][0];
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ weekday: 1, works: false });
    expect(days[1]).toMatchObject({ weekday: 2, works: true, startTime: '06:00' });
  });

  it('offline bundles status, today, schedule, routes and their bbox', async () => {
    withAssignment();
    routeModel.findSchedules.mockResolvedValue([
      { id: 9, weekday: 1, startTime: '06:00', endTime: '10:00' },
    ]);
    shiftModel.listByDriver.mockResolvedValue([
      { weekday: 1, startTime: '06:00', route: { id: 3, name: 'Ruta 3' }, truck: { id: 5 } },
    ]);
    const res = mockRes();
    await controller.offline(req, res);
    const body = res.json.mock.calls[0][0];
    expect(body.generatedAt).toBe('2026-10-19T16:00:00.000Z');
    expect(body.status.status).toBe('active');
    expect(body.today.serviceToday).toBe(true);
    expect(body.schedule.days).toHaveLength(7);
    expect(body.routes).toEqual([
      {
        id: 3,
        name: 'Ruta 3',
        path: route.path,
        colonias: [
          { id: 1, name: 'Centro', position: 1 },
          { id: 2, name: 'La Loma', position: 2 },
        ],
      },
    ]);
    expect(routeModel.findWithColonias).toHaveBeenCalledTimes(1);
    expect(body.bbox).toEqual([-99, 19, -98.99, 19.01]);
  });
});

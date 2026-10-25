import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/routeModel.js', () => ({ findRoutesForColonia: vi.fn() }));
vi.mock('../../../src/services/settings/appSettings.js', () => ({
  getDefaultSpeedKmh: vi.fn(async () => 12),
}));

const routeModel = await import('../../../src/models/routeModel.js');
const { weekCalendar } = await import('../../../src/services/schedule/calendarService.js');

const schedule = (weekday, startTime) => ({ id: weekday, weekday, startTime, endTime: '12:00' });

describe('calendarService.weekCalendar', () => {
  beforeEach(() => vi.clearAllMocks());

  it('approxTime = start time + entry progress / default speed, rounded to 15 min', async () => {
    // 2.2 km at 12 km/h = 11 min → 07:00 + 11 min = 07:11 → 07:15.
    routeModel.findRoutesForColonia.mockResolvedValue([
      {
        routeId: 3,
        routeName: 'Ruta 3',
        entryProgressM: 2200,
        schedules: [schedule(1, '07:00')],
      },
    ]);
    const days = await weekCalendar(10);
    expect(days[0]).toEqual({ weekday: 1, approxTime: '07:15', routeName: 'Ruta 3' });
  });

  it('shows the earliest route when the colonia is in two routes the same day', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([
      { routeId: 3, routeName: 'Ruta 3', entryProgressM: 0, schedules: [schedule(2, '09:00')] },
      {
        routeId: 5,
        routeName: 'Ruta 5',
        entryProgressM: 0,
        schedules: [schedule(2, '06:00'), schedule(4, '06:00')],
      },
    ]);
    const days = await weekCalendar(10);
    expect(days[1]).toEqual({ weekday: 2, approxTime: '06:00', routeName: 'Ruta 5' });
    expect(days[3]).toEqual({ weekday: 4, approxTime: '06:00', routeName: 'Ruta 5' });
  });

  it('has seven days, Monday first, with nulls on days without service', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([
      { routeId: 3, routeName: 'Ruta 3', entryProgressM: 0, schedules: [schedule(7, '08:00')] },
    ]);
    const days = await weekCalendar(10);
    expect(days.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(days[0]).toEqual({ weekday: 1, approxTime: null, routeName: null });
    expect(days[6].approxTime).toBe('08:00');
  });

  it('is all empty for a colonia without routes', async () => {
    routeModel.findRoutesForColonia.mockResolvedValue([]);
    const days = await weekCalendar(10);
    expect(days.every((d) => d.approxTime === null)).toBe(true);
  });
});

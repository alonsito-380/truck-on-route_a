import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/coloniaModel.js', () => ({
  search: vi.fn(),
  locate: vi.fn(),
  nearest: vi.fn(),
  findById: vi.fn(),
}));
vi.mock('../../../src/services/colonias/liveSnapshotService.js', () => ({ getLive: vi.fn() }));
vi.mock('../../../src/services/schedule/calendarService.js', () => ({ weekCalendar: vi.fn() }));

const coloniaModel = await import('../../../src/models/coloniaModel.js');
const { getLive } = await import('../../../src/services/colonias/liveSnapshotService.js');
const { weekCalendar } = await import('../../../src/services/schedule/calendarService.js');
const controller = await import('../../../src/controllers/coloniaController.js');

function mockRes() {
  const res = {};
  res.json = vi.fn(() => res);
  return res;
}

describe('coloniaController', () => {
  beforeEach(() => vi.clearAllMocks());

  it('search returns the matching colonias', async () => {
    coloniaModel.search.mockResolvedValue([{ id: 1, name: 'Centro' }]);
    const res = mockRes();
    await controller.search({ valid: { query: { q: 'cen' } } }, res);
    expect(coloniaModel.search).toHaveBeenCalledWith('cen');
    expect(res.json).toHaveBeenCalledWith([{ id: 1, name: 'Centro' }]);
  });

  it('locate looks up the point and only returns the colonia (nothing is stored)', async () => {
    coloniaModel.locate.mockResolvedValue({ id: 2, name: 'La Loma' });
    const res = mockRes();
    await controller.locate({ valid: { query: { lat: 19.43, lng: -99.13 } } }, res);
    expect(coloniaModel.locate).toHaveBeenCalledWith({
      type: 'Point',
      coordinates: [-99.13, 19.43],
    });
    expect(res.json).toHaveBeenCalledWith({ colonia: { id: 2, name: 'La Loma' }, match: 'inside' });
    expect(coloniaModel.nearest).not.toHaveBeenCalled();
  });

  it('locate falls back to the nearest registered colonia', async () => {
    coloniaModel.locate.mockResolvedValue(null);
    coloniaModel.nearest.mockResolvedValue({ id: 3, name: 'Centro' });
    const res = mockRes();
    await controller.locate({ valid: { query: { lat: 19.43, lng: -99.13 } } }, res);
    expect(res.json).toHaveBeenCalledWith({ colonia: { id: 3, name: 'Centro' }, match: 'nearest' });
  });

  it('getById answers 404 for an unknown colonia', async () => {
    coloniaModel.findById.mockResolvedValue(null);
    await expect(
      controller.getById({ valid: { params: { id: 9 } } }, mockRes()),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it('live returns the snapshot for the signed-in user', async () => {
    getLive.mockResolvedValue({ state: 'no_truck' });
    const res = mockRes();
    const user = { id: 3, role: 'citizen' };
    await controller.live({ valid: { params: { id: 5 } }, user }, res);
    expect(getLive).toHaveBeenCalledWith(5, user);
    expect(res.json).toHaveBeenCalledWith({ state: 'no_truck' });
  });

  it('calendar returns the colonia and its week', async () => {
    coloniaModel.findById.mockResolvedValue({ id: 5, name: 'Centro', zone: {} });
    weekCalendar.mockResolvedValue([{ weekday: 1, approxTime: '07:15', routeName: 'Ruta 3' }]);
    const res = mockRes();
    await controller.calendar({ valid: { params: { id: 5 } } }, res);
    expect(res.json).toHaveBeenCalledWith({
      colonia: { id: 5, name: 'Centro' },
      days: [{ weekday: 1, approxTime: '07:15', routeName: 'Ruta 3' }],
    });
  });

  it('calendar answers 404 for an unknown colonia', async () => {
    coloniaModel.findById.mockResolvedValue(null);
    await expect(
      controller.calendar({ valid: { params: { id: 9 } } }, mockRes()),
    ).rejects.toMatchObject({ status: 404 });
  });
});

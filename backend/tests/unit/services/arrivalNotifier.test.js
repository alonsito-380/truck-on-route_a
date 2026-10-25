import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/userModel.js', () => ({
  listNotifiableCitizensInColonia: vi.fn(async () => []),
}));
vi.mock('../../../src/models/notificationLogModel.js', () => ({ tryInsert: vi.fn() }));
vi.mock('../../../src/services/notifications/pushSender.js', () => ({ send: vi.fn() }));

const userModel = await import('../../../src/models/userModel.js');
const notificationLogModel = await import('../../../src/models/notificationLogModel.js');
const { send } = await import('../../../src/services/notifications/pushSender.js');
const { arrivalNotifierStage, noticeFor } =
  await import('../../../src/services/notifications/arrivalNotifier.js');

const route = {
  id: 3,
  colonias: [
    { id: 10, name: 'Centro' },
    { id: 11, name: 'La Loma' },
  ],
};
// 09:00 in Mexico City.
const position = { recordedAt: '2026-10-22T15:00:00Z' };
const context = (etas) => ({ route, etas, position });

// In-memory notification_logs with its UNIQUE (user, type, service date) key.
let logs;

describe('arrivalNotifier', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    logs = new Set();
    notificationLogModel.tryInsert.mockImplementation(async (userId, _colonia, type, date) => {
      const key = `${userId}|${type}|${date}`;
      if (logs.has(key)) return false;
      logs.add(key);
      return true;
    });
  });

  it('sends eta_10min when the ETA is 600 s or less while approaching', async () => {
    userModel.listNotifiableCitizensInColonia.mockResolvedValue([1, 2]);
    await arrivalNotifierStage(
      context([{ coloniaId: 10, status: 'approaching', etaSeconds: 540 }]),
    );
    expect(userModel.listNotifiableCitizensInColonia).toHaveBeenCalledWith(10, {
      type: 'eta_10min',
      serviceDate: '2026-10-22',
    });
    expect(send).toHaveBeenCalledWith([1, 2], {
      type: 'eta_10min',
      title: 'El camión está cerca',
      body: 'Llega a Centro en aproximadamente 9 minutos',
      coloniaId: 10,
    });
  });

  it('sends nothing while the truck is farther than 10 minutes', async () => {
    await arrivalNotifierStage(
      context([{ coloniaId: 10, status: 'approaching', etaSeconds: 601 }]),
    );
    expect(userModel.listNotifiableCitizensInColonia).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('sends entered_colonia when the truck enters', async () => {
    userModel.listNotifiableCitizensInColonia.mockResolvedValue([4]);
    await arrivalNotifierStage(context([{ coloniaId: 11, status: 'inside' }]));
    expect(send).toHaveBeenCalledWith(
      [4],
      expect.objectContaining({
        type: 'entered_colonia',
        title: 'El camión ya está en tu colonia',
      }),
    );
  });

  it('does not repeat a notice the same day', async () => {
    userModel.listNotifiableCitizensInColonia.mockResolvedValue([1]);
    const eta = [{ coloniaId: 10, status: 'approaching', etaSeconds: 300 }];
    await arrivalNotifierStage(context(eta));
    await arrivalNotifierStage(context(eta));
    expect(send.mock.calls.map(([ids]) => ids)).toEqual([[1], []]);
  });

  it('only notifies who the model returns (notices on and account active)', async () => {
    // The query filters notifications_enabled = 1 and status = 'active' (covered by the
    // integration test); with nobody left, nothing is logged.
    userModel.listNotifiableCitizensInColonia.mockResolvedValue([]);
    await arrivalNotifierStage(context([{ coloniaId: 10, status: 'inside' }]));
    expect(notificationLogModel.tryInsert).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith([], expect.anything());
  });

  it('after a "Sin señal" gap only the entry notice goes out', async () => {
    userModel.listNotifiableCitizensInColonia.mockResolvedValue([1]);
    // Before the gap the truck was far away; it comes back already inside the colonia.
    await arrivalNotifierStage(
      context([{ coloniaId: 10, status: 'approaching', etaSeconds: 1500 }]),
    );
    await arrivalNotifierStage(context([{ coloniaId: 10, status: 'inside' }]));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].type).toBe('entered_colonia');
  });

  it('a citizen who changes address the same day is not notified twice', async () => {
    userModel.listNotifiableCitizensInColonia.mockResolvedValue([1]);
    await arrivalNotifierStage(context([{ coloniaId: 10, status: 'inside' }]));
    // Now living in La Loma: same type, same day.
    await arrivalNotifierStage(context([{ coloniaId: 11, status: 'inside' }]));
    expect(send.mock.calls.map(([ids]) => ids)).toEqual([[1], []]);
  });

  it('does nothing without a route (no assignment)', async () => {
    await arrivalNotifierStage({ position, route: undefined, etas: undefined });
    expect(send).not.toHaveBeenCalled();
  });

  it('passed colonias get no notice and 1 minute is singular', () => {
    expect(noticeFor(route.colonias[0], { status: 'passed', passedAt: null })).toBeNull();
    expect(noticeFor(route.colonias[0], { status: 'approaching', etaSeconds: 20 }).body).toBe(
      'Llega a Centro en aproximadamente 1 minuto',
    );
  });
});

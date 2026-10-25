import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/models/pushTokenModel.js', () => ({
  listForUsers: vi.fn(),
  deleteByToken: vi.fn(),
}));
vi.mock('../../../src/sockets/emitters.js', () => ({ emitToUser: vi.fn() }));

const expoMock = {
  chunkPushNotifications: vi.fn((messages) => [messages]),
  sendPushNotificationsAsync: vi.fn(),
  chunkPushNotificationReceiptIds: vi.fn((ids) => [ids]),
  getPushNotificationReceiptsAsync: vi.fn(),
};
vi.mock('expo-server-sdk', () => {
  function Expo() {
    return expoMock;
  }
  Expo.isExpoPushToken = (token) => token.startsWith('ExponentPushToken[');
  return { Expo };
});

const pushTokenModel = await import('../../../src/models/pushTokenModel.js');
const { emitToUser } = await import('../../../src/sockets/emitters.js');
const { send, processReceipts } = await import('../../../src/services/notifications/pushSender.js');

const message = { type: 'eta_10min', title: 'El camión está cerca', body: 'Llega…', coloniaId: 10 };

describe('pushSender', () => {
  beforeEach(() => vi.clearAllMocks());

  it('socket: emits notification:show to each user', async () => {
    await send([1, 2], message, 'socket');
    expect(emitToUser).toHaveBeenCalledWith(1, 'notification:show', message);
    expect(emitToUser).toHaveBeenCalledWith(2, 'notification:show', message);
  });

  it('log: sends nothing', async () => {
    await send([1], message, 'log');
    expect(emitToUser).not.toHaveBeenCalled();
    expect(pushTokenModel.listForUsers).not.toHaveBeenCalled();
  });

  it('expo: sends to valid tokens and forgets DeviceNotRegistered ones', async () => {
    pushTokenModel.listForUsers.mockResolvedValue([
      { userId: 1, token: 'ExponentPushToken[a]' },
      { userId: 2, token: 'ExponentPushToken[b]' },
      { userId: 3, token: 'not-a-token' },
    ]);
    expoMock.sendPushNotificationsAsync.mockResolvedValue([
      { status: 'ok', id: 't1' },
      { status: 'error', details: { error: 'DeviceNotRegistered' } },
    ]);
    vi.useFakeTimers();
    await send([1, 2, 3], message, 'expo');
    vi.useRealTimers();
    const [sent] = expoMock.sendPushNotificationsAsync.mock.calls[0];
    expect(sent.map((m) => m.to)).toEqual(['ExponentPushToken[a]', 'ExponentPushToken[b]']);
    expect(sent[0]).toMatchObject({ title: message.title, channelId: 'avisos' });
    expect(pushTokenModel.deleteByToken).toHaveBeenCalledWith('ExponentPushToken[b]');
  });

  it('receipts: forgets tokens whose device is no longer registered', async () => {
    expoMock.getPushNotificationReceiptsAsync.mockResolvedValue({
      t1: { status: 'ok' },
      t2: { status: 'error', details: { error: 'DeviceNotRegistered' } },
    });
    await processReceipts(
      new Map([
        ['t1', 'ExponentPushToken[a]'],
        ['t2', 'ExponentPushToken[b]'],
      ]),
    );
    expect(pushTokenModel.deleteByToken).toHaveBeenCalledTimes(1);
    expect(pushTokenModel.deleteByToken).toHaveBeenCalledWith('ExponentPushToken[b]');
  });

  it('does nothing without recipients', async () => {
    await send([], message, 'socket');
    expect(emitToUser).not.toHaveBeenCalled();
  });
});

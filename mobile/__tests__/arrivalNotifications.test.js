import { renderHook, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { useArrivalNotifications } from '../hooks/useArrivalNotifications';
import { api } from '../services/api';
import { showLocal, tryRegisterPushToken } from '../services/notifications';

// A development build: every native module of expo-notifications is present.
jest.mock('../services/nativeModules', () => ({ hasNativeModule: () => true }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => {}),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  getExpoPushTokenAsync: jest.fn(),
  AndroidImportance: { HIGH: 4 },
}));
jest.mock('../services/api', () => ({ api: { post: jest.fn(async () => null) } }));

const mockHandlers = {};
const mockSocket = {
  on: jest.fn((event, handler) => {
    mockHandlers[event] = handler;
  }),
  off: jest.fn(),
};
jest.mock('../hooks/useSocket', () => ({ useSocket: () => ({ socket: mockSocket }) }));

describe('arrival notifications', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows notification:show from the socket as a local notification', async () => {
    Notifications.getExpoPushTokenAsync.mockRejectedValue(new Error('Expo Go'));
    const { unmount } = await renderHook(useArrivalNotifications);
    await waitFor(() => expect(Notifications.setNotificationHandler).toHaveBeenCalled());
    mockHandlers['notification:show']({
      type: 'eta_10min',
      title: 'El camión está cerca',
      body: 'Llega a Centro en aproximadamente 10 minutos',
      coloniaId: 10,
    });
    await waitFor(() =>
      expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          content: {
            title: 'El camión está cerca',
            body: 'Llega a Centro en aproximadamente 10 minutos',
          },
        }),
      ),
    );
    await unmount();
    expect(mockSocket.off).toHaveBeenCalledWith('notification:show', expect.any(Function));
  });

  it('a push token failure (Expo Go) is not an error', async () => {
    Notifications.getExpoPushTokenAsync.mockRejectedValue(new Error('not supported'));
    await expect(tryRegisterPushToken()).resolves.toBe(false);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('registers the push token when there is one', async () => {
    Notifications.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[x]' });
    await expect(tryRegisterPushToken()).resolves.toBe(true);
    expect(api.post).toHaveBeenCalledWith('/me/pushTokens', {
      expoPushToken: 'ExponentPushToken[x]',
    });
  });

  it('showLocal shows the notice right away', async () => {
    await showLocal({ title: 'T', body: 'B' });
    const [{ trigger }] = Notifications.scheduleNotificationAsync.mock.calls[0];
    expect(trigger === null || trigger.channelId === 'avisos').toBe(true);
  });
});

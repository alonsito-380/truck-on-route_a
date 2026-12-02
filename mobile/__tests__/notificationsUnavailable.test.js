import { renderHook } from '@testing-library/react-native';
import { useArrivalNotifications } from '../hooks/useArrivalNotifications';
import {
  configureNotifications,
  ensureNotificationPermission,
  showLocal,
  tryRegisterPushToken,
} from '../services/notifications';
import { loadNotifications, notificationsAvailable } from '../services/notificationsModule';
import { syncReminders } from '../services/reminders';

// What Expo Go on Android does: the package throws while looking up a native module.
jest.mock('expo-notifications', () => {
  throw new Error("Cannot find native module 'ExpoTopicSubscriptionModule'");
});
// Even if every native module looked present, a throwing package must not break the app.
jest.mock('../services/nativeModules', () => ({ hasNativeModule: () => true }));
jest.mock('../services/api', () => ({ api: { post: jest.fn(async () => null) } }));

const mockHandlers = {};
const mockSocket = {
  on: jest.fn((event, handler) => {
    mockHandlers[event] = handler;
  }),
  off: jest.fn(),
};
jest.mock('../hooks/useSocket', () => ({ useSocket: () => ({ socket: mockSocket }) }));

describe('notifications without their native module (Expo Go)', () => {
  beforeAll(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));
  afterAll(() => console.warn.mockRestore());

  it('loads as unavailable instead of throwing', () => {
    expect(loadNotifications()).toBeNull();
    expect(notificationsAvailable()).toBe(false);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('ExpoTopicSubscriptionModule'),
    );
  });

  it('turns every notice function into a harmless no-op', async () => {
    await expect(configureNotifications()).resolves.toBe(false);
    await expect(ensureNotificationPermission()).resolves.toBe(false);
    await expect(showLocal({ title: 'x', body: 'y' })).resolves.toBeUndefined();
    await expect(tryRegisterPushToken()).resolves.toBe(false);
    const bundle = { schedule: { days: [{ weekday: 1, works: true, startTime: '06:00' }] } };
    await expect(syncReminders(bundle, true)).resolves.toBe(0);
  });

  it('keeps the citizen layout hook working when a notice arrives', async () => {
    const { unmount } = await renderHook(useArrivalNotifications);
    expect(() =>
      mockHandlers['notification:show']({ title: 'El camión está cerca', body: '10 minutos' }),
    ).not.toThrow();
    unmount();
  });
});

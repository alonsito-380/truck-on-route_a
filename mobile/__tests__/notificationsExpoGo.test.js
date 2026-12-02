import { Platform } from 'react-native';
import { configureNotifications, showLocal, tryRegisterPushToken } from '../services/notifications';
import {
  isExpoGo,
  loadNotifications,
  notificationsAvailable,
} from '../services/notificationsModule';
import { syncReminders } from '../services/reminders';

// Expo Go: executionEnvironment is "storeClient".
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'storeClient', expoConfig: {} },
  ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
}));
// The package index pulls topicSubscription, which needs ExpoTopicSubscriptionModule. In Expo Go
// it must never be loaded: if it were, this mock would throw like the real app did.
jest.mock('expo-notifications', () => {
  throw new Error("Cannot find native module 'ExpoTopicSubscriptionModule'");
});
// What Expo Go on Android has: the local-notification modules, but no push or topic modules.
jest.mock('../services/nativeModules', () => ({
  hasNativeModule: (name) =>
    !['ExpoTopicSubscriptionModule', 'ExpoPushTokenManager'].includes(name),
}));
const mockLocal = {
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
};
jest.mock('expo-notifications/build/NotificationsHandler', () => ({
  setNotificationHandler: mockLocal.setNotificationHandler,
}));
jest.mock('expo-notifications/build/NotificationPermissions', () => ({
  getPermissionsAsync: mockLocal.getPermissionsAsync,
  requestPermissionsAsync: mockLocal.requestPermissionsAsync,
}));
jest.mock('expo-notifications/build/setNotificationChannelAsync', () => ({
  setNotificationChannelAsync: mockLocal.setNotificationChannelAsync,
}));
jest.mock('expo-notifications/build/scheduleNotificationAsync', () => ({
  scheduleNotificationAsync: mockLocal.scheduleNotificationAsync,
}));
jest.mock('expo-notifications/build/cancelAllScheduledNotificationsAsync', () => ({
  cancelAllScheduledNotificationsAsync: mockLocal.cancelAllScheduledNotificationsAsync,
}));
jest.mock('../services/api', () => ({ api: { post: jest.fn(async () => null) } }));

describe('notifications in Expo Go', () => {
  beforeAll(() => {
    Platform.OS = 'android';
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterAll(() => console.warn.mockRestore());

  it('loads only the local-notification parts, without the package index', () => {
    expect(isExpoGo()).toBe(true);
    expect(notificationsAvailable()).toBe(true);
    expect(console.warn).not.toHaveBeenCalled();
    expect(loadNotifications().AndroidImportance.HIGH).toBeDefined();
  });

  it('shows the arrival notices as local notifications', async () => {
    await expect(configureNotifications()).resolves.toBe(true);
    expect(mockLocal.setNotificationHandler).toHaveBeenCalled();
    expect(mockLocal.setNotificationChannelAsync).toHaveBeenCalledWith(
      'avisos',
      expect.objectContaining({ name: 'Avisos de llegada del camión' }),
    );
    await showLocal({ title: 'El camión está cerca', body: '10 minutos' });
    expect(mockLocal.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({ content: { title: 'El camión está cerca', body: '10 minutos' } }),
    );
  });

  it('schedules the driver reminders and skips the push token', async () => {
    const monday = new Date(2026, 9, 19, 10, 0);
    const bundle = {
      schedule: {
        days: [2].map((weekday) => ({ weekday, works: true, startTime: '06:00' })),
      },
    };
    await expect(syncReminders(bundle, true, monday)).resolves.toBeGreaterThan(0);
    expect(mockLocal.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    await expect(tryRegisterPushToken()).resolves.toBe(false);
  });
});

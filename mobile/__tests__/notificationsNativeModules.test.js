import { Platform } from 'react-native';

// Reproduces the reported crash: the app was not recognised as Expo Go (executionEnvironment
// was not "storeClient"), so the whole package was required and its index looked up
// ExpoTopicSubscriptionModule, which Expo Go on Android lacks. Now the native modules are
// checked before anything is required, so the index is never loaded when one is missing.

const mockPresent = new Set();
jest.mock('../services/nativeModules', () => ({
  hasNativeModule: (name) => mockPresent.has(name),
}));
const mockConstants = { executionEnvironment: 'bare', expoConfig: {} };
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: mockConstants,
  ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
}));
const mockIndexLoads = jest.fn();
jest.mock('expo-notifications', () => {
  mockIndexLoads();
  if (!mockPresent.has('ExpoTopicSubscriptionModule')) {
    throw new Error("Cannot find native module 'ExpoTopicSubscriptionModule'");
  }
  return { full: true };
});
jest.mock('expo-notifications/build/NotificationsHandler', () => ({
  setNotificationHandler: jest.fn(),
}));
jest.mock('expo-notifications/build/NotificationPermissions', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
}));
jest.mock('expo-notifications/build/setNotificationChannelAsync', () => ({
  setNotificationChannelAsync: jest.fn(),
}));
jest.mock('expo-notifications/build/scheduleNotificationAsync', () => ({
  scheduleNotificationAsync: jest.fn(),
}));
jest.mock('expo-notifications/build/cancelAllScheduledNotificationsAsync', () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(),
}));

const LOCAL = [
  'ExpoNotificationsHandlerModule',
  'ExpoNotificationPermissionsModule',
  'ExpoNotificationScheduler',
  'ExpoNotificationChannelManager',
];
const PUSH_ONLY = [
  'ExpoBackgroundNotificationTasksModule',
  'ExpoBadgeModule',
  'ExpoNotificationCategoriesModule',
  'ExpoNotificationChannelGroupManager',
  'ExpoNotificationPresenter',
  'ExpoNotificationsEmitter',
  'ExpoPushTokenManager',
  'NotificationsServerRegistrationModule',
  'ExpoTopicSubscriptionModule',
];

function freshModule() {
  let mod;
  jest.isolateModules(() => {
    mod = require('../services/notificationsModule');
  });
  return mod;
}

describe('picking what part of expo-notifications to load', () => {
  beforeEach(() => {
    Platform.OS = 'android';
    mockPresent.clear();
    mockIndexLoads.mockClear();
    mockConstants.executionEnvironment = 'bare';
    delete mockConstants.appOwnership;
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => console.warn.mockRestore());

  it('loads only the local parts when ExpoTopicSubscriptionModule is missing, even if Expo Go is not detected', () => {
    LOCAL.forEach((name) => mockPresent.add(name));
    const mod = freshModule();
    expect(mod.isExpoGo()).toBe(false);
    expect(mod.notificationsMode()).toBe('local');
    expect(() => mod.loadNotifications()).not.toThrow();
    expect(mod.loadNotifications().setNotificationHandler).toBeDefined();
    expect(mockIndexLoads).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('turns notices off, without throwing, when not even the local modules exist', () => {
    const mod = freshModule();
    expect(mod.notificationsMode()).toBe('none');
    expect(mod.loadNotifications()).toBeNull();
    expect(mod.notificationsAvailable()).toBe(false);
    expect(mockIndexLoads).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('Avisos desactivados'));
  });

  it('never loads the index in Expo Go, even if every module looked present', () => {
    [...LOCAL, ...PUSH_ONLY].forEach((name) => mockPresent.add(name));
    mockConstants.appOwnership = 'expo';
    const mod = freshModule();
    expect(mod.isExpoGo()).toBe(true);
    expect(mod.notificationsMode()).toBe('local');
    mod.loadNotifications();
    expect(mockIndexLoads).not.toHaveBeenCalled();
  });

  it('loads the whole package in a development or store build that has every module', () => {
    [...LOCAL, ...PUSH_ONLY].forEach((name) => mockPresent.add(name));
    const mod = freshModule();
    expect(mod.notificationsMode()).toBe('full');
    expect(mod.loadNotifications()).toEqual({ full: true });
    expect(mockIndexLoads).toHaveBeenCalledTimes(1);
  });
});

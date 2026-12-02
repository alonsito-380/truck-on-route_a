import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { hasNativeModule } from './nativeModules';

// expo-notifications looks up its native modules as soon as each file is imported. Its index
// also loads push-only parts (topicSubscription → ExpoTopicSubscriptionModule) that Expo Go on
// Android does not have, so importing the package there fails.
//
// A try/catch around require() is not enough: this file requires the package lazily, from a
// hook, and Metro reports a module that throws while loading outside of another module's load
// as a fatal "Uncaught Error" before the catch runs. So we never require a file whose native
// modules are missing: we ask for them first with requireOptionalNativeModule, which returns
// null instead of throwing, and pick what to load:
//   'full'  – every native module of the package is here (development or store build);
//   'local' – only the local-notification ones (Expo Go): arrival notices and shift reminders
//             still work, there is just no push token;
//   'none'  – not even those: notices are turned off and the screens show
//             NOTIFICATIONS_UNAVAILABLE_MESSAGE.

export const NOTIFICATIONS_UNAVAILABLE_MESSAGE =
  'Los avisos no funcionan en esta versión de la app (Expo Go). Todo lo demás sí.';

let loaded = false;
let notifications = null;

export function isExpoGo() {
  return (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo'
  );
}

/** Native modules needed by the local-notification files that loadLocalOnly() requires. */
function localModules() {
  const names = [
    'ExpoNotificationsHandlerModule',
    'ExpoNotificationPermissionsModule',
    'ExpoNotificationScheduler',
  ];
  if (Platform.OS === 'android') names.push('ExpoNotificationChannelManager');
  return names;
}

/** Every native module the package index looks up while it loads. */
function allModules() {
  const names = [
    ...localModules(),
    'ExpoBackgroundNotificationTasksModule',
    'ExpoBadgeModule',
    'ExpoNotificationCategoriesModule',
    'ExpoNotificationChannelGroupManager',
    'ExpoNotificationChannelManager',
    'ExpoNotificationPresenter',
    'ExpoNotificationsEmitter',
    'ExpoPushTokenManager',
    'NotificationsServerRegistrationModule',
  ];
  if (Platform.OS === 'android') names.push('ExpoTopicSubscriptionModule');
  return [...new Set(names)];
}

/** Which part of expo-notifications can be loaded safely: 'full', 'local' or 'none'. */
export function notificationsMode() {
  // The web build of the package has no native modules to look up.
  if (Platform.OS === 'web') return 'full';
  if (!isExpoGo() && allModules().every(hasNativeModule)) return 'full';
  if (localModules().every(hasNativeModule)) return 'local';
  return 'none';
}

/** Local notifications only: no push token, no topics, nothing that Expo Go lacks. */
function loadLocalOnly() {
  const { setNotificationHandler } = require('expo-notifications/build/NotificationsHandler');
  const permissions = require('expo-notifications/build/NotificationPermissions');
  const {
    setNotificationChannelAsync,
  } = require('expo-notifications/build/setNotificationChannelAsync');
  const {
    scheduleNotificationAsync,
  } = require('expo-notifications/build/scheduleNotificationAsync');
  const {
    cancelAllScheduledNotificationsAsync,
  } = require('expo-notifications/build/cancelAllScheduledNotificationsAsync');
  const {
    AndroidImportance,
  } = require('expo-notifications/build/NotificationChannelManager.types');
  const { SchedulableTriggerInputTypes } = require('expo-notifications/build/Notifications.types');
  return {
    setNotificationHandler,
    getPermissionsAsync: permissions.getPermissionsAsync,
    requestPermissionsAsync: permissions.requestPermissionsAsync,
    setNotificationChannelAsync,
    scheduleNotificationAsync,
    cancelAllScheduledNotificationsAsync,
    AndroidImportance,
    SchedulableTriggerInputTypes,
    getExpoPushTokenAsync: async () => {
      throw new Error('Expo Go no entrega token de notificaciones push');
    },
  };
}

/** The notifications API (whole package, or local-only in Expo Go), or null if unavailable. */
export function loadNotifications() {
  if (!loaded) {
    loaded = true;
    try {
      const mode = notificationsMode();
      if (mode === 'full') notifications = require('expo-notifications');
      else if (mode === 'local') notifications = loadLocalOnly();
      else {
        notifications = null;
        console.warn('Avisos desactivados: faltan los módulos nativos de expo-notifications');
      }
    } catch (error) {
      notifications = null;
      console.warn(`Avisos desactivados: ${error?.message ?? error}`);
    }
  }
  return notifications;
}

export function notificationsAvailable() {
  return loadNotifications() !== null;
}

import Constants, { ExecutionEnvironment } from 'expo-constants';

// expo-notifications looks up its native modules as soon as each file is imported. Its index
// also loads push-only parts (topicSubscription → ExpoTopicSubscriptionModule) that Expo Go on
// Android does not have, so importing the package there fails with a red error.
//
// In Expo Go we only load the files for local notifications, which is all the app needs (the
// arrival notices come through the socket and the shift reminders are scheduled on the phone).
// In a development or store build the whole package is loaded. If either fails, the notices
// are turned off and the screens show NOTIFICATIONS_UNAVAILABLE_MESSAGE.

export const NOTIFICATIONS_UNAVAILABLE_MESSAGE =
  'Los avisos no funcionan en esta versión de la app (Expo Go). Todo lo demás sí.';

let loaded = false;
let notifications = null;

export function isExpoGo() {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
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
      notifications = isExpoGo() ? loadLocalOnly() : require('expo-notifications');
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

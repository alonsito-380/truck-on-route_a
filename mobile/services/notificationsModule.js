// expo-notifications looks up its native modules as soon as it is imported. Some of them do
// not exist in Expo Go (for example ExpoTopicSubscriptionModule on Android), and a static
// import then throws while the route files load, so every screen fails. It is loaded here
// once, with require inside try/catch: if it fails, only the notices are turned off.

export const NOTIFICATIONS_UNAVAILABLE_MESSAGE =
  'Los avisos no funcionan en esta versión de la app (Expo Go). Todo lo demás sí.';

let loaded = false;
let notifications = null;

/** The expo-notifications module, or null when its native part is missing. */
export function loadNotifications() {
  if (!loaded) {
    loaded = true;
    try {
      notifications = require('expo-notifications');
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

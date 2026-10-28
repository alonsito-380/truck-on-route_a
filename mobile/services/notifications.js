import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { api } from './api';
import { loadNotifications } from './notificationsModule';

// Arrival notices for citizens (US6). Locally they arrive through the socket
// (PUSH_DRIVER=socket) and are shown as local notifications, which work in Expo Go.

export const NOTICES_CHANNEL = 'avisos';

let configured = false;

/**
 * Shows notifications while the app is open and creates the Android channel. Runs once.
 * Returns false when expo-notifications is not available (Expo Go without its native module).
 */
export async function configureNotifications() {
  const Notifications = loadNotifications();
  if (!Notifications) return false;
  if (configured) return true;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(NOTICES_CHANNEL, {
      name: 'Avisos de llegada del camión',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  return true;
}

/** Asks for permission only if it was never answered. */
export async function ensureNotificationPermission() {
  const Notifications = loadNotifications();
  if (!Notifications) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Shows a notification right away (trigger null; on Android, on the "avisos" channel). */
export async function showLocal({ title, body }) {
  const Notifications = loadNotifications();
  if (!Notifications) return;
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: Platform.OS === 'android' ? { channelId: NOTICES_CHANNEL } : null,
  });
}

/**
 * Registers the Expo push token for PUSH_DRIVER=expo. Expo Go cannot get one on Android, so a
 * failure here is expected and not an error: the socket notices keep working.
 */
export async function tryRegisterPushToken() {
  const Notifications = loadNotifications();
  if (!Notifications) return false;
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : {});
    await api.post('/me/pushTokens', { expoPushToken: data });
    return true;
  } catch {
    return false;
  }
}

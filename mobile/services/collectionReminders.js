import { Platform } from 'react-native';
import { loadNotifications } from './notificationsModule';

// "Activar recordatorios" of the Calendario (citizens): a local notice the evening before each
// collection day of the home colonia, for the next 14 days. Local, so it works offline and in
// Expo Go. Only touches its own notices (ids "recoleccion-…").

const PREFIX = 'recoleccion-';
const CHANNEL = 'recordatorios-recoleccion';
const DAYS_AHEAD = 14;
const EVENING_HOUR = 20;

export const isoWeekday = (date) => ((date.getDay() + 6) % 7) + 1;

/** '08:00' → '8:00 a.m.', '13:30' → '1:30 p.m.'; '' when the time is missing. */
export function formatAmPm(time) {
  const [h, m] = String(time ?? '').split(':');
  const hours = Number(h);
  if (!h || m === undefined || Number.isNaN(hours)) return '';
  const suffix = hours < 12 ? 'a.m.' : 'p.m.';
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelve}:${m.slice(0, 2)} ${suffix}`;
}

const dateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Pure: [{ id, date, title, body }] for the collection days of the next 14 days. */
export function buildCollectionReminders(days, coloniaName, now = new Date(), enabled = true) {
  if (!enabled || !Array.isArray(days)) return [];
  const reminders = [];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  for (let offset = 1; offset <= DAYS_AHEAD; offset += 1) {
    const day = new Date(today);
    day.setDate(today.getDate() + offset);
    const service = days.find((d) => d.approxTime && d.weekday === isoWeekday(day));
    if (!service) continue;
    const eve = new Date(day);
    eve.setDate(day.getDate() - 1);
    eve.setHours(EVENING_HOUR, 0, 0, 0);
    const time = formatAmPm(service.approxTime);
    reminders.push({
      id: `${PREFIX}${dateKey(day)}`,
      date: eve,
      title: 'Mañana pasa el camión',
      // "a.m."/"p.m." already end with a period.
      body: `Mañana pasa por ${coloniaName ?? 'tu colonia'}${time ? ` aprox. a las ${time}` : '.'} Saca tu basura a tiempo.`,
    });
  }
  return reminders.filter((r) => r.date > now);
}

/** Replaces the collection notices. Returns how many were scheduled (0 without notices). */
export async function syncCollectionReminders(days, coloniaName, enabled, now = new Date()) {
  const Notifications = loadNotifications();
  if (!Notifications) return 0;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  for (const item of scheduled) {
    if (item.identifier?.startsWith(PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
    }
  }
  const reminders = buildCollectionReminders(days, coloniaName, now, enabled);
  if (reminders.length === 0) return 0;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Recordatorios de recolección',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const permission = await Notifications.getPermissionsAsync();
  const granted =
    permission.granted ||
    (permission.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
  if (!granted) return 0;
  for (const reminder of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: { title: reminder.title, body: reminder.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.date,
        channelId: CHANNEL,
      },
    });
  }
  return reminders.length;
}

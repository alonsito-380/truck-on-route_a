import { Platform } from 'react-native';
import { loadNotifications } from './notificationsModule';

// Local reminders for the driver's shifts (FR-043/044): scheduled on the phone, so they arrive
// even without internet. The phone's clock is assumed to be in the municipality's time zone.

export const REMINDERS_CHANNEL = 'recordatorios';
const DAYS_AHEAD = 14;
const EVENING_HOUR = 20;

/** '06:00' → '6:00', as in "Mañana inicias a las 6:00". */
export function shortTime(time) {
  const [hours, minutes] = String(time ?? '').split(':');
  if (!hours || minutes === undefined) return '--:--';
  return `${Number(hours)}:${minutes}`;
}

const isoWeekday = (date) => ((date.getDay() + 6) % 7) + 1;

function atTime(day, time) {
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date(day);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

const toDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/**
 * Pure: reminders for the shifts of the next 14 days, from `schedule` (GET /driver/me/schedule)
 * at 20:00 the day before and one hour before each shift. Past ones are left out.
 * Returns [{ id, date, title, body }] sorted by date.
 */
export function buildReminders(schedule, now = new Date(), enabled = true) {
  if (!enabled || !schedule?.days) return [];
  const reminders = [];
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  for (let offset = 0; offset < DAYS_AHEAD; offset += 1) {
    const day = new Date(today);
    day.setDate(today.getDate() + offset);
    const shift = schedule.days.find((d) => d.works && d.weekday === isoWeekday(day));
    if (!shift) continue;

    const start = atTime(day, shift.startTime);
    const time = shortTime(shift.startTime);
    const routeName = shift.route?.name ?? 'tu ruta';
    const eve = new Date(day);
    eve.setDate(day.getDate() - 1);
    eve.setHours(EVENING_HOUR, 0, 0, 0);
    const key = toDateKey(day);

    reminders.push(
      {
        id: `turno-${key}-noche`,
        date: eve,
        title: 'Turno de mañana',
        body: `Mañana inicias a las ${time} en la ${routeName}`,
      },
      {
        id: `turno-${key}-hora`,
        date: new Date(start.getTime() - 60 * 60 * 1000),
        title: 'Tu turno inicia en 1 hora',
        body: `Hoy inicias a las ${time} en la ${routeName}`,
      },
    );
  }
  return reminders.filter((r) => r.date > now).sort((a, b) => a.date - b.date);
}

async function ensureChannel(Notifications) {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDERS_CHANNEL, {
    name: 'Recordatorios de turno',
    importance: Notifications.AndroidImportance.HIGH,
  });
}

async function hasPermission(Notifications) {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Cancels every scheduled reminder and, when enabled, schedules those of the next 14 days.
 * Called after each download of the offline bundle and when the switch changes (FR-044/045).
 * Does nothing (returns 0) when expo-notifications is not available.
 */
export async function syncReminders(bundle, enabled, now = new Date()) {
  const Notifications = loadNotifications();
  if (!Notifications) return 0;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const reminders = buildReminders(bundle?.schedule, now, enabled);
  if (reminders.length === 0) return 0;
  await ensureChannel(Notifications);
  if (!(await hasPermission(Notifications))) return 0;
  for (const reminder of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: { title: reminder.title, body: reminder.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.date,
        channelId: REMINDERS_CHANNEL,
      },
    });
  }
  return reminders.length;
}

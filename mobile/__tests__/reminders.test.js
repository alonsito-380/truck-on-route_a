import * as Notifications from 'expo-notifications';
import { buildReminders, shortTime, syncReminders } from '../services/reminders';

// A development build: every native module of expo-notifications is present.
jest.mock('../services/nativeModules', () => ({ hasNativeModule: () => true }));
jest.mock('expo-notifications', () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {}),
  setNotificationChannelAsync: jest.fn(async () => {}),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const ruta3 = { id: 3, name: 'Ruta 3' };
const days = (worked) => ({
  days: [1, 2, 3, 4, 5, 6, 7].map((weekday) =>
    worked[weekday]
      ? { weekday, works: true, startTime: worked[weekday], route: ruta3 }
      : { weekday, works: false },
  ),
});

// Monday 19 October 2026, 10:00 local time.
const monday10 = new Date(2026, 9, 19, 10, 0);

describe('buildReminders', () => {
  it('reminds at 20:00 the day before and one hour before the shift', () => {
    const reminders = buildReminders(days({ 3: '06:00' }), monday10);
    const [eve, hour] = reminders;
    expect(eve.date).toEqual(new Date(2026, 9, 20, 20, 0));
    expect(eve.body).toBe('Mañana inicias a las 6:00 en la Ruta 3');
    expect(hour.date).toEqual(new Date(2026, 9, 21, 5, 0));
    expect(hour.body).toContain('6:00');
  });

  it('leaves out the reminders that already passed', () => {
    // Today's 10:30 shift: Sunday 20:00 and today 9:30 already passed; next Monday's stay.
    const reminders = buildReminders(days({ 1: '10:30' }), monday10);
    expect(reminders.every((r) => r.date > monday10)).toBe(true);
    expect(reminders[0].date).toEqual(new Date(2026, 9, 25, 20, 0));
  });

  it('keeps the one-hour reminder when only the evening one passed', () => {
    const reminders = buildReminders(days({ 1: '12:00' }), monday10);
    expect(reminders[0].date).toEqual(new Date(2026, 9, 19, 11, 0));
  });

  it('covers 14 days', () => {
    const everyDay = days({
      1: '06:00',
      2: '06:00',
      3: '06:00',
      4: '06:00',
      5: '06:00',
      6: '06:00',
      7: '06:00',
    });
    const reminders = buildReminders(everyDay, monday10);
    // Today's two reminders passed: 13 shifts left with two reminders each.
    expect(reminders).toHaveLength(26);
    const last = reminders[reminders.length - 1].date;
    expect(last < new Date(2026, 10, 2)).toBe(true);
  });

  it('is empty when reminders are disabled', () => {
    expect(buildReminders(days({ 3: '06:00' }), monday10, false)).toEqual([]);
  });

  it('formats times without the leading zero', () => {
    expect(shortTime('06:00')).toBe('6:00');
    expect(shortTime('14:30')).toBe('14:30');
  });
});

describe('syncReminders', () => {
  beforeEach(() => jest.clearAllMocks());

  it('cancels everything and schedules the new reminders by date', async () => {
    const count = await syncReminders({ schedule: days({ 3: '06:00' }) }, true, monday10);
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(count).toBe(4);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        trigger: expect.objectContaining({ type: 'date', channelId: 'recordatorios' }),
      }),
    );
  });

  it('only cancels when disabled', async () => {
    await syncReminders({ schedule: days({ 3: '06:00' }) }, false, monday10);
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('schedules nothing without permission', async () => {
    Notifications.getPermissionsAsync.mockResolvedValueOnce({ granted: false, canAskAgain: false });
    expect(await syncReminders({ schedule: days({ 3: '06:00' }) }, true, monday10)).toBe(0);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

import { TZDate } from '@date-fns/tz';
import { addDays, format, getISODay, parseISO } from 'date-fns';
import { env } from '../config/env.js';

// Every business date (service day, weekday, schedule times) is local to APP_TIMEZONE.

/** Local service date as 'YYYY-MM-DD'. */
export function serviceDate(now = new Date(), tz = env.APP_TIMEZONE) {
  return format(new TZDate(now, tz), 'yyyy-MM-dd');
}

/** ISO weekday in the local time zone: 1 = Monday … 7 = Sunday. */
export function weekday(now = new Date(), tz = env.APP_TIMEZONE) {
  return getISODay(new TZDate(now, tz));
}

/** Local 'HH:mm' of an instant. */
export function toLocalHHMM(date, tz = env.APP_TIMEZONE) {
  return format(new TZDate(date, tz), 'HH:mm');
}

/** ISO weekday of a local date string 'YYYY-MM-DD'. */
export function weekdayOfDate(dateString) {
  return getISODay(parseISO(dateString));
}

/** Adds days to a local date string and returns another 'YYYY-MM-DD'. */
export function addDaysToDate(dateString, days) {
  return format(addDays(parseISO(dateString), days), 'yyyy-MM-dd');
}

/** Converts a local date ('YYYY-MM-DD') and time ('HH:mm[:ss]') into a UTC Date. */
export function localDateTimeToUtc(dateString, timeString, tz = env.APP_TIMEZONE) {
  const [year, month, day] = dateString.split('-').map(Number);
  const [hours, minutes, seconds = 0] = timeString.split(':').map(Number);
  return new Date(new TZDate(year, month - 1, day, hours, minutes, seconds, tz).getTime());
}

/** 'HH:mm[:ss]' → minutes after midnight. */
export function timeToMinutes(timeString) {
  const [hours, minutes] = timeString.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Minutes after midnight → 'HH:mm'. */
export function minutesToTime(totalMinutes) {
  const minutes = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

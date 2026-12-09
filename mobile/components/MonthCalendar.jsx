import { Pressable, Text, View } from 'react-native';
import { isoWeekday } from '../services/collectionReminders';
import { Icon } from './ui/Icon';

export const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const WEEKDAY_LONG = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

const sameDay = (a, b) =>
  a &&
  b &&
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Miércoles, 10 de octubre" */
export function longDate(date) {
  return `${WEEKDAY_LONG[date.getDay()]}, ${date.getDate()} de ${MONTHS[date.getMonth()]}`;
}

/** 6 weeks × 7 days (Sunday first) around `month`. */
function gridOf(month) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    return day;
  });
}

/**
 * Month of calendario.jpeg: a green dot under each collection day (and the words in the
 * accessibility label, not only the color); the chosen day is a filled green circle.
 * `collectionDays` is a Set of ISO weekdays (1 = Monday).
 */
export function MonthCalendar({ month, collectionDays, today, selected, onSelect, onChangeMonth }) {
  const days = gridOf(month);
  const weeks = [0, 1, 2, 3, 4, 5].map((w) => days.slice(w * 7, w * 7 + 7));
  const title = `${capitalize(MONTHS[month.getMonth()])} ${month.getFullYear()}`;
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between rounded-full bg-surface-variant px-1">
        <Pressable
          onPress={() => onChangeMonth(-1)}
          accessibilityRole="button"
          accessibilityLabel="Mes anterior"
          className="min-h-touch min-w-touch items-center justify-center"
        >
          <Icon name="chevron-left" size={30} className="text-primary" />
        </Pressable>
        <Text accessibilityRole="header" className="font-sans-bold text-heading text-on-surface">
          {title}
        </Text>
        <Pressable
          onPress={() => onChangeMonth(1)}
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          className="min-h-touch min-w-touch items-center justify-center"
        >
          <Icon name="chevron-right" size={30} className="text-primary" />
        </Pressable>
      </View>
      <View className="flex-row">
        {WEEKDAY_SHORT.map((name) => (
          <Text
            key={name}
            className="flex-1 text-center font-sans-bold text-caption text-on-surface-variant"
          >
            {name}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0].toISOString()} className="flex-row">
          {week.map((day) => {
            const inMonth = day.getMonth() === month.getMonth();
            const collects = collectionDays.has(isoWeekday(day));
            const isSelected = sameDay(day, selected);
            const isToday = sameDay(day, today);
            const label = `${isToday ? 'Hoy, ' : ''}${longDate(day)}${collects ? ', día de recolección' : ', sin recolección'}`;
            return (
              <Pressable
                key={day.toISOString()}
                onPress={() => onSelect(day)}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: isSelected }}
                className="min-h-touch flex-1 items-center justify-center"
              >
                <View
                  className={`h-10 w-10 items-center justify-center rounded-full ${
                    isSelected ? 'bg-primary' : isToday ? 'border-2 border-primary' : ''
                  }`}
                >
                  <Text
                    className={`font-sans-bold text-body ${
                      isSelected
                        ? 'text-on-primary'
                        : inMonth
                          ? 'text-on-surface'
                          : 'text-on-surface-variant opacity-60'
                    }`}
                  >
                    {day.getDate()}
                  </Text>
                </View>
                <View
                  className={`mt-0.5 h-1.5 w-1.5 rounded-full ${collects && inMonth ? 'bg-accent' : ''}`}
                />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** First collection day from `from` (included) in the next 7 days, or null. */
export function nextCollection(from, collectionDays) {
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(from);
    day.setDate(from.getDate() + offset);
    if (collectionDays.has(isoWeekday(day))) return day;
  }
  return null;
}

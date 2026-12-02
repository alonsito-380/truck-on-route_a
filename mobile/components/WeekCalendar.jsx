import { Text, View } from 'react-native';
import { weekdayName } from '../services/etaFormat';
import { shortTime } from '../services/reminders';
import { Icon } from './ui/Icon';

/**
 * Monday to Sunday, one ≥ 56 dp row per day (FR-031). Today is marked with primary-container
 * and the "Hoy" label, not with color alone; free days say "Sin recolección".
 */
export function WeekCalendar({ days, today }) {
  const list = Array.isArray(days) ? days : [];
  return (
    <View className="gap-2">
      {list.map((day) => {
        const isToday = day.weekday === today;
        const name = weekdayName(day.weekday);
        const detail = day.approxTime
          ? `Aproximadamente a las ${shortTime(day.approxTime)}`
          : 'Sin recolección';
        return (
          <View
            key={day.weekday}
            accessible
            accessibilityLabel={`${isToday ? 'Hoy, ' : ''}${name}: ${detail}${day.routeName ? `, ${day.routeName}` : ''}`}
            className={`min-h-[56px] flex-row items-center gap-3 rounded-control px-4 py-2 ${
              isToday ? 'bg-primary-container' : 'bg-surface'
            }`}
          >
            <Icon
              name={day.approxTime ? 'local-shipping' : 'event-busy'}
              className={
                isToday
                  ? 'text-on-primary-container'
                  : day.approxTime
                    ? 'text-primary'
                    : 'text-neutral'
              }
            />
            <View className="flex-1">
              <View className="flex-row items-center gap-2">
                <Text
                  className={`font-sans-bold text-body ${isToday ? 'text-on-primary-container' : 'text-on-surface'}`}
                >
                  {name}
                </Text>
                {isToday ? (
                  <Text className="rounded-full bg-primary px-2 font-sans-bold text-caption text-on-primary">
                    Hoy
                  </Text>
                ) : null}
              </View>
              {day.routeName ? (
                <Text
                  className={`font-sans text-caption ${isToday ? 'text-on-primary-container' : 'text-on-surface-variant'}`}
                >
                  {day.routeName}
                </Text>
              ) : null}
            </View>
            <Text
              className={`font-sans-bold text-caption ${
                isToday
                  ? 'text-on-primary-container'
                  : day.approxTime
                    ? 'text-on-surface'
                    : 'text-on-surface-variant'
              }`}
            >
              {day.approxTime ? `≈ ${shortTime(day.approxTime)}` : 'Sin recolección'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

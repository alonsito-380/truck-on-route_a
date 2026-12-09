import { Text, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { OfflineBanner } from '../../components/ui/OfflineBanner';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { useDriverOffline } from '../../hooks/useDriverOffline';
import { weekdayName } from '../../services/etaFormat';
import { shortTime } from '../../services/reminders';

/** "Mi horario" (FR-042): Monday to Sunday, works or rests, start time and route. */
export default function DriverScheduleScreen() {
  const { bundle, stale } = useDriverOffline();
  const days = bundle?.schedule?.days ?? [];

  return (
    <Screen scroll>
      <ScreenHeader
        icon="calendar-month"
        title="Mi horario"
        subtitle="Tus días y horas de trabajo"
      />
      {stale ? <OfflineBanner /> : null}
      <Card className="gap-1 py-2">
        {days.length === 0 ? (
          <Text className="font-sans text-body text-on-surface-variant">
            Aún no tienes horario registrado.
          </Text>
        ) : (
          days.map((day) => (
            <View
              key={day.weekday}
              accessible
              className="min-h-[60px] flex-row items-center gap-3 border-b border-divider py-2"
            >
              <View
                className={`h-11 w-11 items-center justify-center rounded-full ${
                  day.works ? 'bg-primary-container' : 'bg-surface-variant'
                }`}
              >
                <Icon
                  name={day.works ? 'local-shipping' : 'hotel'}
                  className={day.works ? 'text-primary' : 'text-neutral'}
                />
              </View>
              <View className="flex-1">
                <Text className="font-sans-bold text-body text-on-surface">
                  {weekdayName(day.weekday)}
                </Text>
                <Text className="font-sans text-caption text-on-surface-variant">
                  {day.works
                    ? [
                        day.route?.name,
                        day.truck?.economicNumber && `Camión ${day.truck.economicNumber}`,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Trabajas'
                    : 'Descansas'}
                </Text>
              </View>
              {day.works ? (
                <Text className="rounded-full bg-primary px-3 py-1 font-sans-bold text-caption text-on-primary">
                  {shortTime(day.startTime)}
                </Text>
              ) : null}
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

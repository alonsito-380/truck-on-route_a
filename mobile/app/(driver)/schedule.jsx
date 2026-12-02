import { Text, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { OfflineBanner } from '../../components/ui/OfflineBanner';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { useDriverOffline } from '../../hooks/useDriverOffline';
import { weekdayName } from '../../services/etaFormat';
import { shortTime } from '../../services/reminders';

/** "Mi horario semanal" (FR-042): Monday to Sunday, works or rests, start time and route. */
export default function DriverScheduleScreen() {
  const { bundle, stale } = useDriverOffline();
  const days = bundle?.schedule?.days ?? [];

  return (
    <Screen scroll>
      <ScreenHeader title="Mi horario semanal" />
      {stale ? <OfflineBanner /> : null}
      <Card className="gap-1">
        {days.length === 0 ? (
          <Text className="font-sans text-body text-on-surface-variant">
            Aún no tienes horario registrado.
          </Text>
        ) : (
          days.map((day) => (
            <View
              key={day.weekday}
              accessible
              className="min-h-[56px] flex-row items-center gap-3 border-b border-outline py-2"
            >
              <Icon
                name={day.works ? 'work-outline' : 'hotel'}
                className={day.works ? 'text-primary' : 'text-neutral'}
              />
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
                <Text className="font-sans-bold text-body text-on-surface">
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

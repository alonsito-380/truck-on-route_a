import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Switch, Text, View } from 'react-native';
import { ColoniaPicker } from '../../../components/ColoniaPicker';
import { ColoniaSearch } from '../../../components/ColoniaSearch';
import { MonthCalendar, longDate, nextCollection } from '../../../components/MonthCalendar';
import { Card } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Icon } from '../../../components/ui/Icon';
import { Screen } from '../../../components/ui/Screen';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { useMyLocation } from '../../../hooks/useMyLocation';
import { useSessionStore } from '../../../hooks/useSessionStore';
import { useSocket } from '../../../hooks/useSocket';
import { api } from '../../../services/api';
import {
  formatAmPm,
  isoWeekday,
  syncCollectionReminders,
} from '../../../services/collectionReminders';
import {
  NOTIFICATIONS_UNAVAILABLE_MESSAGE,
  notificationsAvailable,
} from '../../../services/notificationsModule';

const calendarKey = (coloniaId) => ['colonias', coloniaId, 'calendar'];
const startOfToday = () => {
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  return day;
};

function isCalendarQuery(query) {
  return query.queryKey[2] === 'calendar';
}

/** Green card "Próxima recolección" with the day and the approximate time. */
function NextCollectionCard({ day, time }) {
  const text = day ? longDate(day) : 'Sin recolección programada';
  const schedule = time ? `Horario aproximado: ${time}` : null;
  return (
    <View
      accessible
      accessibilityLabel={`Próxima recolección: ${text}${schedule ? `. ${schedule}` : ''}`}
      className="flex-row items-center gap-3 rounded-card bg-primary-container p-4"
    >
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary">
        <Icon name="event-available" size={28} className="text-on-primary" />
      </View>
      <View className="flex-1">
        <Text className="font-sans text-caption text-on-primary-container">
          Próxima recolección
        </Text>
        <Text className="font-sans-bold text-heading text-on-primary-container">{text}</Text>
        {schedule ? (
          <Text className="font-sans text-caption text-on-primary-container">{schedule}</Text>
        ) : null}
      </View>
    </View>
  );
}

function Legend() {
  return (
    <View className="flex-row flex-wrap justify-center gap-x-5 gap-y-1">
      <View className="flex-row items-center gap-1.5">
        <View className="h-2.5 w-2.5 rounded-full bg-accent" />
        <Text className="font-sans text-caption text-on-surface-variant">Día de recolección</Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        <View className="h-2.5 w-2.5 rounded-full border border-outline" />
        <Text className="font-sans text-caption text-on-surface-variant">Sin recolección</Text>
      </View>
    </View>
  );
}

/**
 * Calendario (calendario.jpeg, FR-031/032): colonia picker, month with a dot on collection
 * days, next collection and the reminders switch. Refetched on focus and on route:changed.
 */
export default function CalendarScreen() {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const homeColonia = user?.address?.colonia ?? null;
  const [chosen, setChosen] = useState(null);
  // The colonia where the citizen is (location permission), else the home one.
  const located = useMyLocation((state) => state.colonia);
  const locating = useMyLocation((state) => state.locating);
  const initLocation = useMyLocation((state) => state.init);
  useEffect(() => {
    initLocation();
  }, [initLocation]);
  const colonia = chosen ?? located ?? homeColonia;
  const fromLocation = !chosen && Boolean(located) && located.id === colonia?.id;
  const [month, setMonth] = useState(() => {
    const today = startOfToday();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selected, setSelected] = useState(startOfToday);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();
  const { socket } = useSocket();
  const remindersOn = user?.preferences?.remindersEnabled === true;

  const calendar = useQuery({
    queryKey: calendarKey(colonia?.id),
    queryFn: () => api.get(`/colonias/${colonia.id}/calendar`),
    enabled: Boolean(colonia?.id),
  });
  const days = useMemo(
    () => (Array.isArray(calendar.data?.days) ? calendar.data.days : []),
    [calendar.data],
  );
  const collectionDays = useMemo(
    () => new Set(days.filter((d) => d.approxTime).map((d) => d.weekday)),
    [days],
  );

  useFocusEffect(
    useCallback(() => {
      queryClient.invalidateQueries({ queryKey: ['colonias'], predicate: isCalendarQuery });
    }, [queryClient]),
  );

  useEffect(() => {
    if (!socket) return undefined;
    const refetch = () =>
      queryClient.invalidateQueries({ queryKey: ['colonias'], predicate: isCalendarQuery });
    socket.on('route:changed', refetch);
    return () => socket.off('route:changed', refetch);
  }, [socket, queryClient]);

  // Reminders always follow the home colonia, whatever colonia is being looked at.
  const isHome = homeColonia?.id != null && homeColonia.id === colonia?.id;
  useEffect(() => {
    if (!isHome || !calendar.data) return;
    syncCollectionReminders(days, homeColonia.name, remindersOn).catch(() => {});
  }, [isHome, calendar.data, days, homeColonia?.name, remindersOn]);

  async function toggleReminders(value) {
    if (saving) return;
    setSaving(true);
    try {
      setUser(await api.patch('/me/preferences', { remindersEnabled: value }));
    } catch (error) {
      Alert.alert('No se guardó el cambio', error.message);
    } finally {
      setSaving(false);
    }
  }

  const next = nextCollection(selected, collectionDays);
  const nextTime = next ? days.find((d) => d.weekday === isoWeekday(next))?.approxTime : null;
  const canRemind = notificationsAvailable() && Boolean(homeColonia);

  return (
    <Screen scroll>
      <ScreenHeader
        icon="calendar-month"
        title="Calendario"
        subtitle="Días y horario aproximado de recolección"
      />
      <ColoniaSearch onSelect={setChosen} />
      {!colonia && locating ? (
        <ActivityIndicator size="large" accessibilityLabel="Buscando tu colonia" />
      ) : !colonia ? (
        <ColoniaPicker onSelect={setChosen} />
      ) : calendar.isLoading ? (
        <ActivityIndicator size="large" accessibilityLabel="Cargando el calendario" />
      ) : calendar.error ? (
        <EmptyState
          icon="cloud-off"
          title="No pudimos cargar el calendario"
          message={calendar.error.message}
          actionLabel="Reintentar"
          onAction={() => calendar.refetch()}
        />
      ) : (
        <>
          <View className="flex-row items-center gap-1.5 px-1">
            <Icon name="place" size={20} className="text-primary" />
            <Text accessibilityRole="header" className="font-sans-bold text-body text-on-surface">
              {calendar.data?.colonia?.name ?? colonia.name}
            </Text>
            {fromLocation ? (
              <Text className="rounded-full bg-primary-container px-2 py-0.5 font-sans text-caption text-on-primary-container">
                Tu ubicación
              </Text>
            ) : null}
          </View>
          <Card className="gap-2 p-3">
            <MonthCalendar
              month={month}
              collectionDays={collectionDays}
              today={startOfToday()}
              selected={selected}
              onSelect={setSelected}
              onChangeMonth={(step) =>
                setMonth((current) => new Date(current.getFullYear(), current.getMonth() + step, 1))
              }
            />
          </Card>
          {collectionDays.size === 0 ? (
            // The month stays visible; this card says there is no collection yet.
            <View
              accessible
              className="flex-row items-center gap-3 rounded-card bg-surface-variant p-4"
            >
              <Icon name="event-busy" size={28} className="text-neutral" />
              <Text className="flex-1 font-sans-bold text-body text-on-surface">
                Sin recolección programada en tu colonia
              </Text>
            </View>
          ) : (
            <NextCollectionCard day={next} time={formatAmPm(nextTime)} />
          )}
          <Legend />
          <Card className="flex-row items-center gap-3 py-3">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-container">
              <Icon name="notifications-active" className="text-primary" />
            </View>
            <View className="flex-1">
              <Text className="font-sans-bold text-body text-on-surface">
                Activar recordatorios
              </Text>
              <Text className="font-sans text-caption text-on-surface-variant">
                {!notificationsAvailable()
                  ? NOTIFICATIONS_UNAVAILABLE_MESSAGE
                  : homeColonia
                    ? `La noche anterior a cada recolección en ${homeColonia.name}`
                    : 'Registra tu domicilio en Mi cuenta para recibirlos'}
              </Text>
            </View>
            <Switch
              value={remindersOn && canRemind}
              onValueChange={toggleReminders}
              disabled={!canRemind || saving}
              accessibilityLabel="Activar recordatorios"
            />
          </Card>
          <Text className="font-sans text-caption text-on-surface-variant">
            Las horas son aproximadas y pueden variar según el tráfico.
          </Text>
        </>
      )}
    </Screen>
  );
}

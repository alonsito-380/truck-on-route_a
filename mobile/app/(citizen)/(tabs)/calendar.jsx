import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import { ColoniaSearch } from '../../../components/ColoniaSearch';
import { WeekCalendar } from '../../../components/WeekCalendar';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Screen } from '../../../components/ui/Screen';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { useSessionStore } from '../../../hooks/useSessionStore';
import { useSocket } from '../../../hooks/useSocket';
import { api } from '../../../services/api';

const calendarKey = (coloniaId) => ['colonias', coloniaId, 'calendar'];
const isoToday = () => ((new Date().getDay() + 6) % 7) + 1;

/**
 * Calendario (FR-031/032): the home colonia by default, any other through the search. It is
 * fetched again when the tab gets focus and when a route changes (route:changed).
 */
export default function CalendarScreen() {
  const homeColonia = useSessionStore((state) => state.user?.address?.colonia ?? null);
  const [chosen, setChosen] = useState(null);
  const colonia = chosen ?? homeColonia;
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  const calendar = useQuery({
    queryKey: calendarKey(colonia?.id),
    queryFn: () => api.get(`/colonias/${colonia.id}/calendar`),
    enabled: Boolean(colonia?.id),
  });

  useFocusEffect(
    useCallback(() => {
      queryClient.invalidateQueries({ queryKey: ['colonias'], predicate: isCalendarQuery });
    }, [queryClient]),
  );

  useEffect(() => {
    if (!socket) return undefined;
    // The socket only joins the rooms of the colonia open in the Mapa tab; focusing this tab
    // covers the rest.
    const refetch = () =>
      queryClient.invalidateQueries({ queryKey: ['colonias'], predicate: isCalendarQuery });
    socket.on('route:changed', refetch);
    return () => socket.off('route:changed', refetch);
  }, [socket, queryClient]);

  return (
    <Screen scroll>
      <ScreenHeader title="Calendario" subtitle="Días y horario aproximado de recolección" />
      <ColoniaSearch onSelect={setChosen} />
      {!colonia ? (
        <EmptyState
          icon="travel-explore"
          title="Elige una colonia"
          message="Busca tu colonia arriba para ver qué días pasa el camión."
        />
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
          <Text accessibilityRole="header" className="font-sans-bold text-heading text-on-surface">
            {calendar.data?.colonia?.name ?? colonia.name}
          </Text>
          {calendar.data?.days?.length ? (
            <WeekCalendar days={calendar.data.days} today={isoToday()} />
          ) : (
            <EmptyState
              icon="event-busy"
              title="Sin días de recolección"
              message="Esta colonia todavía no tiene días de recolección programados."
            />
          )}
          <Text className="font-sans text-caption text-on-surface-variant">
            Las horas son aproximadas y pueden variar según el tráfico.
          </Text>
        </>
      )}
    </Screen>
  );
}

function isCalendarQuery(query) {
  return query.queryKey[2] === 'calendar';
}

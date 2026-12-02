import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { api } from '../../services/api';
import { formatDateTime } from '../../services/etaFormat';

const SESSIONS_KEY = ['me', 'sessions'];

/** Sesiones abiertas (FR-037): each device, "Este dispositivo" marked, and closing the others. */
export default function SessionsScreen() {
  const queryClient = useQueryClient();
  const sessions = useQuery({ queryKey: SESSIONS_KEY, queryFn: () => api.get('/me/sessions') });
  const close = useMutation({
    mutationFn: (id) => api.delete(`/me/sessions/${id}`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY }),
    onError: (error) => Alert.alert('No se cerró la sesión', error.message),
  });

  function confirmClose(session) {
    Alert.alert(
      'Cerrar sesión',
      `Se cerrará la sesión en ${session.deviceLabel || 'ese dispositivo'}. Tendrá que volver a iniciar sesión ahí.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar sesión', style: 'destructive', onPress: () => close.mutate(session.id) },
      ],
    );
  }

  return (
    <Screen scroll>
      <ScreenHeader title="Sesiones abiertas" back />
      {sessions.isLoading ? (
        <ActivityIndicator size="large" accessibilityLabel="Cargando sesiones" />
      ) : sessions.error ? (
        <EmptyState
          icon="cloud-off"
          title="No pudimos cargar tus sesiones"
          message={sessions.error.message}
          actionLabel="Reintentar"
          onAction={() => sessions.refetch()}
        />
      ) : !sessions.data?.length ? (
        <EmptyState icon="devices" title="No hay sesiones abiertas" />
      ) : (
        sessions.data.map((session) => (
          <Card key={session.id} className="gap-3">
            <View className="flex-row items-center gap-3">
              <Icon
                name={session.client === 'web' ? 'computer' : 'smartphone'}
                className="text-primary"
              />
              <View className="flex-1">
                <Text className="font-sans-bold text-body text-on-surface">
                  {session.deviceLabel || 'Dispositivo'}
                </Text>
                <Text className="font-sans text-caption text-on-surface-variant">
                  {`Último uso: ${formatDateTime(session.lastUsedAt)}`}
                </Text>
              </View>
              {session.current ? (
                <Text className="rounded-full bg-primary-container px-3 py-1 font-sans-bold text-caption text-on-primary-container">
                  Este dispositivo
                </Text>
              ) : null}
            </View>
            {session.current ? null : (
              <AppButton
                label="Cerrar sesión"
                icon="logout"
                variant="secondary"
                loading={close.isPending && close.variables === session.id}
                onPress={() => confirmClose(session)}
              />
            )}
          </Card>
        ))
      )}
    </Screen>
  );
}

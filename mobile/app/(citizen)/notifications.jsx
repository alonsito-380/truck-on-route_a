import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Card } from '../../components/ui/Card';
import { ListRow } from '../../components/ui/ListRow';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { useSessionStore } from '../../hooks/useSessionStore';
import { api } from '../../services/api';
import {
  NOTIFICATIONS_UNAVAILABLE_MESSAGE,
  notificationsAvailable,
} from '../../services/notificationsModule';

/** Notificaciones (campanita del Mapa y Mi cuenta): arrival notices and collection reminders. */
export default function NotificationsScreen() {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const [saving, setSaving] = useState(false);
  const available = notificationsAvailable();
  const noticesOn = user?.preferences?.notificationsEnabled !== false;
  const remindersOn = user?.preferences?.remindersEnabled === true;

  async function save(body) {
    if (saving) return;
    setSaving(true);
    try {
      setUser(await api.patch('/me/preferences', body));
    } catch (error) {
      Alert.alert('No se guardó el cambio', error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen scroll>
      <ScreenHeader
        back
        icon="notifications-active"
        title="Notificaciones"
        subtitle="Avisos del camión"
      />
      <Card className="gap-0 px-4 py-1">
        <ListRow
          icon="local-shipping"
          title="Avisos de llegada del camión"
          subtitle={
            available
              ? 'Cuando esté a unos 10 minutos y cuando entre a tu colonia'
              : NOTIFICATIONS_UNAVAILABLE_MESSAGE
          }
          toggle={{
            value: noticesOn && available,
            onChange: (value) => save({ notificationsEnabled: value }),
            disabled: !available || saving,
          }}
        />
        <ListRow
          icon="event-available"
          title="Recordatorios de recolección"
          subtitle="La noche anterior a cada día de recolección de tu colonia"
          toggle={{
            value: remindersOn && available,
            onChange: (value) => save({ remindersEnabled: value }),
            disabled: !available || saving,
          }}
        />
      </Card>
      <Text className="px-1 font-sans text-caption text-on-surface-variant">
        Los recordatorios se programan al abrir el Calendario de tu colonia.
      </Text>
    </Screen>
  );
}

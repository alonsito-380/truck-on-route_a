import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { PrivacyNoticeModal } from '../../components/PrivacyNoticeModal';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { ListRow } from '../../components/ui/ListRow';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { useDriverOffline } from '../../hooks/useDriverOffline';
import { useSessionStore } from '../../hooks/useSessionStore';
import { api } from '../../services/api';
import { shareMyData } from '../../services/dataExport';
import {
  NOTIFICATIONS_UNAVAILABLE_MESSAGE,
  loadNotifications,
  notificationsAvailable,
} from '../../services/notificationsModule';
import * as offlineStore from '../../services/offlineStore';
import { syncReminders } from '../../services/reminders';

/** Ajustes: reminders on/off (FR-045) and sign-out, which also forgets the saved data. */
export default function DriverSettingsScreen() {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const signOut = useSessionStore((state) => state.signOut);
  const { bundle } = useDriverOffline();
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const enabled = user?.preferences?.remindersEnabled !== false;

  async function toggleReminders(value) {
    setSaving(true);
    try {
      const updated = await api.patch('/me/preferences', { remindersEnabled: value });
      setUser(updated);
      await syncReminders(bundle, value);
    } catch (error) {
      Alert.alert('No se guardó el cambio', error.message);
    } finally {
      setSaving(false);
    }
  }

  async function leave() {
    setLeaving(true);
    try {
      await offlineStore.clear().catch(() => {});
      await loadNotifications()
        ?.cancelAllScheduledNotificationsAsync()
        .catch(() => {});
    } finally {
      await signOut();
    }
  }

  return (
    <Screen scroll>
      <ScreenHeader title="Ajustes" />
      <Card className="gap-1">
        <Text className="font-sans-bold text-heading text-on-surface">{user?.fullName}</Text>
        <Text className="font-sans text-body text-on-surface-variant">{user?.email}</Text>
      </Card>
      <Card>
        <ListRow
          icon="notifications-active"
          title="Recordatorios de turno"
          subtitle={
            notificationsAvailable()
              ? 'A las 20:00 del día anterior y 1 hora antes de iniciar'
              : NOTIFICATIONS_UNAVAILABLE_MESSAGE
          }
          toggle={{
            value: enabled,
            onChange: saving ? () => {} : toggleReminders,
            disabled: !notificationsAvailable(),
          }}
        />
      </Card>
      <Card>
        <ListRow
          icon="privacy-tip"
          title="Aviso de privacidad"
          subtitle="Incluye cómo usamos la ubicación durante tu turno"
          onPress={() => setPrivacyOpen(true)}
        />
        <ListRow
          icon="download"
          title="Descargar mis datos"
          subtitle="Una copia de tu información"
          onPress={() =>
            shareMyData().catch((error) => Alert.alert('No se pudieron obtener', error.message))
          }
        />
      </Card>
      <PrivacyNoticeModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <AppButton
        label="Cerrar sesión"
        icon="logout"
        variant="secondary"
        loading={leaving}
        onPress={leave}
      />
    </Screen>
  );
}

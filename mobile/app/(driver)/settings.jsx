import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { PrivacyNoticeModal } from '../../components/PrivacyNoticeModal';
import { ProfilePhoto } from '../../components/ProfilePhoto';
import { AppButton } from '../../components/ui/AppButton';
import { Card } from '../../components/ui/Card';
import { ListRow } from '../../components/ui/ListRow';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useDriverOffline } from '../../hooks/useDriverOffline';
import { useSessionStore } from '../../hooks/useSessionStore';
import { useThemePreference } from '../../hooks/useThemePreference';
import { api } from '../../services/api';
import { properName } from '../../services/names';
import { shareMyData } from '../../services/dataExport';
import {
  NOTIFICATIONS_UNAVAILABLE_MESSAGE,
  loadNotifications,
  notificationsAvailable,
} from '../../services/notificationsModule';
import * as offlineStore from '../../services/offlineStore';
import { syncReminders } from '../../services/reminders';

const THEMES = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'system', label: 'Sistema' },
];

/**
 * Ajustes del chofer: profile (the account is created by the admin), theme, shift reminders
 * (FR-045) and sign-out, which also forgets the saved data.
 */
export default function DriverSettingsScreen() {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const signOut = useSessionStore((state) => state.signOut);
  const { bundle } = useDriverOffline();
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const enabled = user?.preferences?.remindersEnabled !== false;
  const theme = useThemePreference((state) => state.preference);
  const setTheme = useThemePreference((state) => state.setPreference);

  async function chooseTheme(value) {
    const previous = theme;
    setTheme(value);
    try {
      setUser(await api.patch('/me/preferences', { theme: value }));
    } catch (error) {
      setTheme(previous);
      Alert.alert('No se guardó el cambio', error.message);
    }
  }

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
      <ScreenHeader icon="settings" title="Ajustes" subtitle="Perfil, tema y sesión" />
      <Card className="flex-row items-center gap-4">
        <ProfilePhoto user={user} size={64} />
        <View className="flex-1">
          <Text className="font-sans-bold text-heading text-on-surface">
            {properName(user?.fullName)}
          </Text>
          <Text className="font-sans text-caption text-on-surface-variant">{user?.email}</Text>
          {user?.phone ? (
            <Text className="font-sans text-caption text-on-surface-variant">{user.phone}</Text>
          ) : null}
          <Text className="pt-1 font-sans text-caption text-on-surface-variant">
            Tus datos los actualiza el administrador.
          </Text>
        </View>
      </Card>
      <Card>
        <SegmentedControl label="Tema" options={THEMES} value={theme} onChange={chooseTheme} />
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
          subtitle="Solo se usa el GPS del camión, no tu celular"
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
        variant="outline"
        loading={leaving}
        onPress={leave}
      />
    </Screen>
  );
}

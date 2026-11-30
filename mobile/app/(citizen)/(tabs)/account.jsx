import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { PrivacyNoticeModal } from '../../../components/PrivacyNoticeModal';
import { ProfilePhoto } from '../../../components/ProfilePhoto';
import { Card } from '../../../components/ui/Card';
import { ListRow } from '../../../components/ui/ListRow';
import { Screen } from '../../../components/ui/Screen';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { SegmentedControl } from '../../../components/ui/SegmentedControl';
import { useSessionStore } from '../../../hooks/useSessionStore';
import { useThemePreference } from '../../../hooks/useThemePreference';
import { api } from '../../../services/api';
import { shareMyData } from '../../../services/dataExport';
import {
  NOTIFICATIONS_UNAVAILABLE_MESSAGE,
  notificationsAvailable,
} from '../../../services/notificationsModule';

const THEMES = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'system', label: 'Sistema' },
];

function Section({ title, children }) {
  return (
    <View className="gap-2">
      <Text
        accessibilityRole="header"
        className="px-1 font-sans-bold text-label uppercase text-on-surface-variant"
      >
        {title}
      </Text>
      <Card className="gap-2 py-2">{children}</Card>
    </View>
  );
}

/**
 * Mi cuenta (plan.md, screen 11): photo and name, then "Cuenta", "Preferencias" and "Sesión"
 * like the settings screen of the old app.
 */
export default function AccountScreen() {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const signOut = useSessionStore((state) => state.signOut);
  const theme = useThemePreference((state) => state.preference);
  const setTheme = useThemePreference((state) => state.setPreference);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const noticesOn = user?.preferences?.notificationsEnabled !== false;

  async function savePreference(body, undo) {
    if (saving) return;
    setSaving(true);
    try {
      setUser(await api.patch('/me/preferences', body));
    } catch (error) {
      undo?.();
      Alert.alert('No se guardó el cambio', error.message);
    } finally {
      setSaving(false);
    }
  }

  function chooseTheme(value) {
    const previous = theme;
    // Applied at once; the server copy follows the user to other devices (FR-036).
    setTheme(value);
    savePreference({ theme: value }, () => setTheme(previous));
  }

  return (
    <Screen scroll>
      <ScreenHeader title="Mi cuenta" />
      <View className="items-center gap-2 py-2">
        <ProfilePhoto user={user} size={96} />
        <Text className="font-sans-bold text-heading text-on-surface">{user?.fullName}</Text>
        <Text className="font-sans text-body text-on-surface-variant">{user?.email}</Text>
      </View>

      <Section title="Cuenta">
        <ListRow
          icon="person-outline"
          title="Mi perfil"
          subtitle="Foto, datos y domicilio"
          onPress={() => router.push('/profile')}
        />
        <ListRow
          icon="lock-outline"
          title="Cambiar contraseña"
          onPress={() => router.push('/change-password')}
        />
        <ListRow
          icon="devices"
          title="Sesiones abiertas"
          subtitle="Dispositivos donde entraste"
          onPress={() => router.push('/sessions')}
        />
      </Section>

      <Section title="Privacidad">
        <ListRow
          icon="privacy-tip"
          title="Aviso de privacidad"
          subtitle="Cómo usamos y protegemos tus datos"
          onPress={() => setPrivacyOpen(true)}
        />
        <ListRow
          icon="download"
          title="Descargar mis datos"
          subtitle="Una copia de toda tu información"
          onPress={() =>
            shareMyData().catch((error) => Alert.alert('No se pudieron obtener', error.message))
          }
        />
        <ListRow
          icon="delete-forever"
          title="Eliminar mi cuenta"
          subtitle="Borra tus datos de forma permanente"
          onPress={() => router.push('/delete-account')}
          danger
        />
      </Section>

      <Section title="Preferencias">
        <ListRow
          icon="notifications-active"
          title="Avisos de llegada del camión"
          subtitle={
            notificationsAvailable()
              ? 'Cuando esté a unos 10 minutos y cuando entre a tu colonia'
              : NOTIFICATIONS_UNAVAILABLE_MESSAGE
          }
          toggle={{
            value: noticesOn,
            onChange: (value) => savePreference({ notificationsEnabled: value }),
            disabled: !notificationsAvailable(),
          }}
        />
        <View className="pb-2">
          <SegmentedControl label="Tema" options={THEMES} value={theme} onChange={chooseTheme} />
        </View>
      </Section>

      <Section title="Sesión">
        <ListRow icon="logout" title="Cerrar sesión" onPress={signOut} />
      </Section>

      <PrivacyNoticeModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </Screen>
  );
}

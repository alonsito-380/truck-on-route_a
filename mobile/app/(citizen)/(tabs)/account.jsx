import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { PrivacyNoticeModal } from '../../../components/PrivacyNoticeModal';
import { ProfilePhoto } from '../../../components/ProfilePhoto';
import { Card } from '../../../components/ui/Card';
import { Icon } from '../../../components/ui/Icon';
import { ListRow } from '../../../components/ui/ListRow';
import { Screen } from '../../../components/ui/Screen';
import { SegmentedControl } from '../../../components/ui/SegmentedControl';
import { useSessionStore } from '../../../hooks/useSessionStore';
import { useThemePreference } from '../../../hooks/useThemePreference';
import { api } from '../../../services/api';
import { properName } from '../../../services/names';
import { shareMyData } from '../../../services/dataExport';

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
        className="px-2 font-sans-bold text-caption uppercase text-on-surface-variant"
      >
        {title}
      </Text>
      <Card className="gap-0 px-4 py-1">{children}</Card>
    </View>
  );
}

/** Profile card of cuenta.jpeg: photo or initials, name, e-mail and the edit button. */
function ProfileCard({ user }) {
  return (
    <Card className="flex-row items-center gap-4">
      <ProfilePhoto user={user} size={72} />
      <View className="flex-1">
        <Text numberOfLines={2} className="font-sans-bold text-heading text-on-surface">
          {properName(user?.fullName)}
        </Text>
        <Text numberOfLines={1} className="font-sans text-caption text-on-surface-variant">
          {user?.email}
        </Text>
      </View>
      <Pressable
        onPress={() => router.push('/profile')}
        accessibilityRole="button"
        accessibilityLabel="Editar mi perfil"
        className="h-12 w-12 items-center justify-center rounded-full bg-primary-container active:opacity-80"
      >
        <Icon name="edit" className="text-primary" />
      </Pressable>
    </Card>
  );
}

/**
 * Mi cuenta (cuenta.jpeg): profile card, then Cuenta, Privacidad, Preferencias, Acerca de and
 * Sesión. No city name is written here: it comes from the configuration (Acerca de).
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

  const coloniaName = user?.address?.colonia?.name;
  return (
    <Screen scroll>
      <ProfileCard user={user} />

      <Section title="Cuenta">
        <ListRow
          icon="person-outline"
          title="Mi perfil"
          subtitle="Foto, datos y domicilio"
          onPress={() => router.push('/profile')}
        />
        <ListRow
          icon="place"
          title="Mi colonia"
          subtitle={coloniaName ?? 'Elige tu colonia con un toque'}
          onPress={() => router.push('/my-colonia')}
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
          title="Notificaciones"
          subtitle={noticesOn ? 'Avisos de llegada activados' : 'Avisos de llegada desactivados'}
          onPress={() => router.push('/notifications')}
        />
        <View className="gap-2 pb-3">
          <View className="flex-row items-center gap-4 py-2">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-container">
              <Icon name="settings" className="text-on-primary-container" />
            </View>
            <Text className="font-sans-bold text-body text-on-surface">Configuración</Text>
          </View>
          <SegmentedControl label="Tema" options={THEMES} value={theme} onChange={chooseTheme} />
        </View>
      </Section>

      <Section title="Acerca de">
        <ListRow
          icon="info-outline"
          title="Acerca de Truck On Route"
          subtitle="Versión y servicio"
          onPress={() => router.push('/about')}
        />
      </Section>

      <Section title="Sesión">
        <ListRow icon="logout" title="Cerrar sesión" onPress={signOut} />
      </Section>

      <PrivacyNoticeModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </Screen>
  );
}

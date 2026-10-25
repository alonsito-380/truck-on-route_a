import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { PrivacyNoticeModal } from '../../../components/PrivacyNoticeModal';
import { Card } from '../../../components/ui/Card';
import { ListRow } from '../../../components/ui/ListRow';
import { Screen } from '../../../components/ui/Screen';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { useSessionStore } from '../../../hooks/useSessionStore';
import { api } from '../../../services/api';

function initials(fullName = '') {
  return fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

function Section({ title, children }) {
  return (
    <View className="gap-2">
      <Text
        accessibilityRole="header"
        className="px-1 font-sans-bold text-label uppercase text-on-surface-variant"
      >
        {title}
      </Text>
      <Card className="py-2">{children}</Card>
    </View>
  );
}

/**
 * Mi cuenta (plan.md, screen 11): photo and name, then "Cuenta", "Preferencias" and "Sesión"
 * like the settings screen of the old app. US8 adds the profile, password, theme, sessions and
 * account deletion.
 */
export default function AccountScreen() {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const signOut = useSessionStore((state) => state.signOut);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const noticesOn = user?.preferences?.notificationsEnabled !== false;

  async function toggleNotices(value) {
    if (saving) return;
    setSaving(true);
    try {
      setUser(await api.patch('/me/preferences', { notificationsEnabled: value }));
    } catch (error) {
      Alert.alert('No se guardó el cambio', error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen scroll>
      <ScreenHeader title="Mi cuenta" />
      <View className="items-center gap-2 py-2">
        <View
          className="h-24 w-24 items-center justify-center rounded-full bg-primary-container"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text className="font-sans-bold text-title text-on-primary-container">
            {initials(user?.fullName)}
          </Text>
        </View>
        <Text className="font-sans-bold text-heading text-on-surface">{user?.fullName}</Text>
        <Text className="font-sans text-body text-on-surface-variant">{user?.email}</Text>
      </View>

      <Section title="Cuenta">
        <ListRow
          icon="privacy-tip"
          title="Aviso de privacidad"
          subtitle="Cómo usamos tus datos"
          onPress={() => setPrivacyOpen(true)}
        />
      </Section>

      <Section title="Preferencias">
        <ListRow
          icon="notifications-active"
          title="Avisos de llegada del camión"
          subtitle="Cuando esté a unos 10 minutos y cuando entre a tu colonia"
          toggle={{ value: noticesOn, onChange: toggleNotices }}
        />
      </Section>

      <Section title="Sesión">
        <ListRow icon="logout" title="Cerrar sesión" onPress={signOut} danger />
      </Section>

      <PrivacyNoticeModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </Screen>
  );
}

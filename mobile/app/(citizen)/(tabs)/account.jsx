import { Text } from 'react-native';
import { AppButton } from '../../../components/ui/AppButton';
import { Card } from '../../../components/ui/Card';
import { Screen } from '../../../components/ui/Screen';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { useSessionStore } from '../../../hooks/useSessionStore';

// Temporary "Mi cuenta" so citizens can sign out during phases 1-4. US6 (T127) and US8 (T141)
// build the full screen.
export default function AccountScreen() {
  const user = useSessionStore((state) => state.user);
  const signOut = useSessionStore((state) => state.signOut);
  return (
    <Screen scroll>
      <ScreenHeader title="Mi cuenta" />
      <Card className="gap-1">
        <Text className="font-sans-bold text-heading text-on-surface">{user?.fullName}</Text>
        <Text className="font-sans text-body text-on-surface-variant">{user?.email}</Text>
      </Card>
      <AppButton label="Cerrar sesión" icon="logout" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

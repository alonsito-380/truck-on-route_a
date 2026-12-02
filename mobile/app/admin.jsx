import { Text } from 'react-native';
import { BrandHeader } from '../components/BrandHeader';
import { AppButton } from '../components/ui/AppButton';
import { Card } from '../components/ui/Card';
import { Screen } from '../components/ui/Screen';
import { useSessionStore } from '../hooks/useSessionStore';

// If this section fails, show "Algo salió mal · Reintentar" instead of the red screen.
export { ErrorBoundary } from '../components/ErrorScreen';

/** Administrators manage the system from the web panel; the app only tells them so. */
export default function AdminNoticeScreen() {
  const signOut = useSessionStore((state) => state.signOut);
  return (
    <Screen scroll edges={['top', 'bottom']}>
      <BrandHeader subtitle={null} />
      <Card className="gap-4">
        <Text className="text-center font-sans-bold text-heading text-on-surface">
          Usa el panel web para administrar
        </Text>
        <Text className="text-center font-sans text-body text-on-surface-variant">
          Desde la computadora puedes registrar camiones, rutas y choferes, y ver todos los camiones
          en tiempo real.
        </Text>
        <AppButton label="Cerrar sesión" icon="logout" variant="secondary" onPress={signOut} />
      </Card>
    </Screen>
  );
}

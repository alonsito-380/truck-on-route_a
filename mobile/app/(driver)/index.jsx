import { AppButton } from '../../components/ui/AppButton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { useSessionStore } from '../../hooks/useSessionStore';

// Temporary screen so drivers can sign in during phases 1-4. US5 (T116) replaces it with the
// "Hoy" tab, the weekly schedule and the settings.
export default function DriverPlaceholderScreen() {
  const signOut = useSessionStore((state) => state.signOut);
  return (
    <Screen scroll>
      <ScreenHeader title="Hoy" />
      <EmptyState
        icon="construction"
        title="Sección del chofer en construcción"
        message="Pronto verás aquí tu camión, tu ruta del día y tu horario semanal."
      />
      <AppButton label="Cerrar sesión" icon="logout" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

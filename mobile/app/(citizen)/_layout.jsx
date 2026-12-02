import { Stack } from 'expo-router';
import { PrivacyGate } from '../../components/PrivacyGate';
import { useArrivalNotifications } from '../../hooks/useArrivalNotifications';

// If this section fails, show "Algo salió mal · Reintentar" instead of the red screen.
export { ErrorBoundary } from '../../components/ErrorScreen';

/** Citizen section: the tabs plus the screens opened from Mi cuenta (US8). */
export default function CitizenLayout() {
  useArrivalNotifications();
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <PrivacyGate />
    </>
  );
}

import { Stack } from 'expo-router';
import { PrivacyGate } from '../../components/PrivacyGate';
import { useArrivalNotifications } from '../../hooks/useArrivalNotifications';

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

import { Tabs } from 'expo-router';
import { PrivacyGate } from '../../components/PrivacyGate';
import { TabBar } from '../../components/ui/TabBar';
import { useDriverOfflineSync } from '../../hooks/useDriverOffline';

/** Driver tabs (plan.md, Navegación): Hoy · Mi horario · Ajustes. Keeps the offline bundle fresh. */
export default function DriverLayout() {
  useDriverOfflineSync();
  return (
    <>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
        <Tabs.Screen name="index" options={{ title: 'Hoy', iconName: 'today' }} />
        <Tabs.Screen
          name="schedule"
          options={{ title: 'Mi horario', iconName: 'calendar-month' }}
        />
        <Tabs.Screen name="settings" options={{ title: 'Ajustes', iconName: 'settings' }} />
      </Tabs>
      <PrivacyGate />
    </>
  );
}

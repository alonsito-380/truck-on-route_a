import { Tabs } from 'expo-router';
import { TabBar } from '../../../components/ui/TabBar';

// If this section fails, show "Algo salió mal · Reintentar" instead of the red screen.
export { ErrorBoundary } from '../../../components/ErrorScreen';

/** Citizen tabs (plan.md, Navegación): Mapa · Calendario · Ayuda · Mi cuenta. */
export default function CitizenTabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Mapa', iconName: 'place' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendario', iconName: 'calendar-month' }} />
      <Tabs.Screen name="help" options={{ title: 'Ayuda', iconName: 'help-outline' }} />
      <Tabs.Screen name="account" options={{ title: 'Mi cuenta', iconName: 'person-outline' }} />
    </Tabs>
  );
}

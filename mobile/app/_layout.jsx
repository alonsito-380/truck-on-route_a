import '../global.css';
import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useSessionRevoked } from '../hooks/useSessionRevoked';
import { SocketProvider } from '../hooks/useSocket';
import { useSessionStore } from '../hooks/useSessionStore';

// If this section fails, show "Algo salió mal · Reintentar" instead of the red screen.
export { ErrorBoundary } from '../components/ErrorScreen';

// May reject if the splash screen is already gone (fast refresh); that is harmless.
SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30 * 1000 } },
});

// Lives inside SocketProvider, which the hook needs.
function SessionWatcher() {
  useSessionRevoked();
  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold });
  const status = useSessionStore((state) => state.status);
  const role = useSessionStore((state) => state.user?.role);
  const hydrate = useSessionStore((state) => state.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const ready = fontsLoaded && status !== 'loading';

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // The splash screen stays up until the font and the saved session are loaded.
  if (!ready) return null;

  const signedIn = status === 'signedIn';
  return (
    <QueryClientProvider client={queryClient}>
      <SocketProvider>
        <SessionWatcher />
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && role === 'citizen'}>
            <Stack.Screen name="(citizen)" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && role === 'driver'}>
            <Stack.Screen name="(driver)" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn && role === 'admin'}>
            <Stack.Screen name="admin" />
          </Stack.Protected>
        </Stack>
      </SocketProvider>
    </QueryClientProvider>
  );
}

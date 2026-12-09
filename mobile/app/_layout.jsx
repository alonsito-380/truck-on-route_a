import '../global.css';
import {
  AtkinsonHyperlegible_400Regular,
  AtkinsonHyperlegible_700Bold,
  AtkinsonHyperlegible_700Bold_Italic,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AppSplash } from '../components/brand/AppSplash';
import { useCachedBranding } from '../hooks/useBranding';
import { useSessionRevoked } from '../hooks/useSessionRevoked';
import { SocketProvider } from '../hooks/useSocket';
import { useSessionStore } from '../hooks/useSessionStore';
import { getCachedBranding, loadStartupConfig } from '../services/branding';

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

/** Session and /config/public, read once when the app opens (never after a login). */
function useStartup() {
  const hydrate = useSessionStore((state) => state.hydrate);
  const setCachedBranding = useCachedBranding((state) => state.setBranding);
  const [configLoaded, setConfigLoaded] = useState(false);

  useEffect(() => {
    hydrate();
    getCachedBranding().then((branding) => branding && setCachedBranding(branding));
    loadStartupConfig()
      .then((config) => {
        if (config) queryClient.setQueryData(['config', 'public'], config);
      })
      .finally(() => setConfigLoaded(true));
  }, [hydrate, setCachedBranding]);

  return configLoaded;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
    // The slogan uses the real italic face (the synthetic one is clipped on Android).
    AtkinsonHyperlegible_700Bold_Italic,
  });
  const status = useSessionStore((state) => state.status);
  const role = useSessionStore((state) => state.user?.role);
  const cachedBranding = useCachedBranding((state) => state.branding);
  const configLoaded = useStartup();
  // Once the loading screen ends it never comes back: signing in or up only shows a spinner
  // inside the button.
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);

  // The native splash (logo only) stays until the font is loaded; then the photo splash
  // (splash.jpeg) counts to 100 % for at least SPLASH_MIN_MS (constants/splash.js) and until
  // the saved session and the configuration are loaded.
  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;
  if (!splashDone) {
    return (
      <AppSplash
        branding={cachedBranding ?? undefined}
        ready={status !== 'loading' && configLoaded}
        onDone={finishSplash}
      />
    );
  }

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

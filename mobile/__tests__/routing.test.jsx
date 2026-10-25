import { Redirect, Stack, Tabs } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

// Same file structure and guards as app/_layout.jsx, with plain screens, to check that each role
// lands in its own section and that the "(citizen)" and "(driver)" index routes do not collide.
function routes(session) {
  const signedIn = session.status === 'signedIn';
  const Root = () => (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && session.role === 'citizen'}>
        <Stack.Screen name="(citizen)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && session.role === 'driver'}>
        <Stack.Screen name="(driver)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && session.role === 'admin'}>
        <Stack.Screen name="admin" />
      </Stack.Protected>
    </Stack>
  );
  const Stacked = () => <Stack screenOptions={{ headerShown: false }} />;
  const Tabbed = () => <Tabs screenOptions={{ headerShown: false }} />;
  return {
    _layout: Root,
    '(auth)/_layout': Stacked,
    '(auth)/index': () => <Redirect href="/login" />,
    '(auth)/login': () => <Text>Pantalla de inicio de sesión</Text>,
    '(citizen)/_layout': Stacked,
    '(citizen)/(tabs)/_layout': Tabbed,
    '(citizen)/(tabs)/index': () => <Text>Mapa del ciudadano</Text>,
    '(citizen)/(tabs)/account': () => <Text>Mi cuenta</Text>,
    '(driver)/_layout': Tabbed,
    '(driver)/index': () => <Text>Hoy del chofer</Text>,
    '(driver)/schedule': () => <Text>Mi horario semanal</Text>,
    admin: () => <Text>Usa el panel web para administrar</Text>,
  };
}

describe('navigation by role', () => {
  it('sends signed-out users to the login', async () => {
    await renderRouter(routes({ status: 'signedOut' }), { initialUrl: '/' });
    expect(await screen.findByText('Pantalla de inicio de sesión')).toBeOnTheScreen();
  });

  it('shows the map to citizens', async () => {
    await renderRouter(routes({ status: 'signedIn', role: 'citizen' }), { initialUrl: '/' });
    // Tabs do not paint their screens in Jest; the router's segments show where we landed.
    expect(screen).toHaveSegments(['(citizen)', '(tabs)']);
    expect(screen).toHavePathname('/');
  });

  it('shows the driver section to drivers', async () => {
    await renderRouter(routes({ status: 'signedIn', role: 'driver' }), { initialUrl: '/' });
    expect(screen).toHaveSegments(['(driver)']);
    expect(screen).toHavePathname('/');
  });

  it('tells admins to use the web panel', async () => {
    await renderRouter(routes({ status: 'signedIn', role: 'admin' }), { initialUrl: '/' });
    expect(await screen.findByText('Usa el panel web para administrar')).toBeOnTheScreen();
  });
});

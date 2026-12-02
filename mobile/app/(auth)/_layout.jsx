import { Stack } from 'expo-router';

// If this section fails, show "Algo salió mal · Reintentar" instead of the red screen.
export { ErrorBoundary } from '../../components/ErrorScreen';

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

import { Pressable, Text, View } from 'react-native';

/**
 * Friendly screen shown by the route Error Boundaries instead of the red error screen.
 * It uses the system font on purpose: the root boundary can show before the app font loads.
 */
export function ErrorScreen({ retry }) {
  return (
    <View
      accessibilityRole="alert"
      className="flex-1 items-center justify-center gap-4 bg-background px-6"
    >
      <Text style={{ fontWeight: '700' }} className="text-center text-heading text-on-surface">
        Algo salió mal
      </Text>
      <Text className="text-center text-body text-on-surface-variant">
        No pudimos mostrar esta pantalla. Revisa tu conexión e inténtalo de nuevo.
      </Text>
      <Pressable
        onPress={() => retry?.()}
        accessibilityRole="button"
        accessibilityLabel="Reintentar"
        className="min-h-control w-full items-center justify-center rounded-control bg-primary px-5 active:opacity-80"
      >
        <Text style={{ fontWeight: '700' }} className="text-label text-on-primary">
          Reintentar
        </Text>
      </Pressable>
    </View>
  );
}

/** expo-router picks this up from each layout: `export { ErrorBoundary } from '…/ErrorScreen'`. */
export function ErrorBoundary(props) {
  return <ErrorScreen {...props} />;
}

import { Linking, Text, View } from 'react-native';
import { AppButton } from './ui/AppButton';
import { Card } from './ui/Card';
import { Icon } from './ui/Icon';

/**
 * Explains why the app asks for the location before the system prompt (FR-014), and what to do
 * if the citizen denied it (acceptance scenario 2).
 */
export function LocationPermissionNotice({ permission, onAllow, onSkip }) {
  const denied = permission === 'denied';
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-container">
          <Icon name="my-location" className="text-on-primary-container" />
        </View>
        <Text
          accessibilityRole="header"
          className="flex-1 font-sans-bold text-heading text-on-surface"
        >
          {denied ? 'No tenemos tu ubicación' : '¿Usamos tu ubicación?'}
        </Text>
      </View>
      <Text className="font-sans text-body text-on-surface-variant">
        La usamos solo para centrar el mapa y saber en qué colonia estás. No guardamos tu ubicación.
      </Text>
      {denied ? (
        <>
          <Text className="font-sans text-body text-on-surface-variant">
            Te mostramos la colonia de tu domicilio. Si quieres, puedes activar la ubicación en los
            ajustes del teléfono.
          </Text>
          <AppButton
            label="Abrir ajustes"
            variant="secondary"
            icon="settings"
            onPress={() => Linking.openSettings().catch(() => {})}
          />
        </>
      ) : (
        <>
          <AppButton label="Permitir ubicación" icon="my-location" onPress={onAllow} />
          <AppButton label="Ahora no" variant="ghost" onPress={onSkip} />
        </>
      )}
    </Card>
  );
}

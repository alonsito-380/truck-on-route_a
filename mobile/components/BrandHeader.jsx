import { Image, Text, View } from 'react-native';

const LOGO_MARK = require('../assets/images/logo-mark.png');

/** Simplified mark + name, used on login, register and the admin notice. */
export function BrandHeader({ title = 'Truck On Route', subtitle = 'Tu ruta de recolección' }) {
  return (
    <View className="items-center gap-2 pb-2 pt-6">
      <Image
        source={LOGO_MARK}
        className="h-24 w-24"
        accessibilityIgnoresInvertColors
        accessibilityLabel="Logo de Truck On Route"
      />
      <Text
        accessibilityRole="header"
        className="text-center font-sans-bold text-title text-primary"
      >
        {title}
      </Text>
      {subtitle ? (
        <Text className="text-center font-sans text-body text-on-surface-variant">{subtitle}</Text>
      ) : null}
    </View>
  );
}

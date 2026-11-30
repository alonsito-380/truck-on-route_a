import { Image, Text, View } from 'react-native';

const LOGO_MARK = require('../assets/images/logo-mark.png');

/** Simplified mark + name, used on login, register and the admin notice. */
export function BrandHeader({
  title = 'Truck On Route',
  subtitle = 'El camión de la basura de Huauchinango, en tiempo real',
}) {
  return (
    <View className="items-center gap-2 pb-2 pt-6">
      <View className="rounded-[36px] bg-primary-container p-3">
        <Image
          source={LOGO_MARK}
          className="h-24 w-24 rounded-[26px]"
          accessibilityIgnoresInvertColors
          accessibilityLabel="Logo de Truck On Route"
        />
      </View>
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

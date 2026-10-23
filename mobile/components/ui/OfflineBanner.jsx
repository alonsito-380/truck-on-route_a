import { Text, View } from 'react-native';
import { Icon } from './Icon';

export function OfflineBanner({ message = 'Sin conexión: mostrando datos guardados' }) {
  return (
    <View
      className="flex-row items-center gap-2 rounded-control bg-warning-container px-4 py-3"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icon name="cloud-off" className="text-warning" />
      <Text className="flex-1 font-sans-bold text-caption text-warning">{message}</Text>
    </View>
  );
}

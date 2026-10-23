import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Icon } from './Icon';

/** Screen title (replaces the native header). `back` shows a 48 dp back button. */
export function ScreenHeader({ title, subtitle, back = false }) {
  return (
    <View className="flex-row items-center gap-2 py-2">
      {back ? (
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Regresar"
          className="min-h-touch min-w-touch items-center justify-center rounded-full active:bg-surface-variant"
        >
          <Icon name="arrow-back" className="text-on-surface" />
        </Pressable>
      ) : null}
      <View className="flex-1">
        <Text accessibilityRole="header" className="font-sans-bold text-title text-on-surface">
          {title}
        </Text>
        {subtitle ? (
          <Text className="font-sans text-body text-on-surface-variant">{subtitle}</Text>
        ) : null}
      </View>
    </View>
  );
}

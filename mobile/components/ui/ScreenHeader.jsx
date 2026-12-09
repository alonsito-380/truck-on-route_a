import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { LeavesSprig } from '../brand/Brand';
import { Icon } from './Icon';

/**
 * Screen title. With `icon` it is the header card of the designs (Calendario, Ayuda): green
 * icon, title, subtitle and leaves. `back` shows a 48 dp back button.
 */
export function ScreenHeader({ title, subtitle, back = false, icon }) {
  const backButton = back ? (
    <Pressable
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel="Regresar"
      className="min-h-touch min-w-touch items-center justify-center rounded-full bg-surface active:bg-surface-variant"
    >
      <Icon name="arrow-back" className="text-on-surface" />
    </Pressable>
  ) : null;

  if (icon) {
    return (
      <View className="flex-row items-center gap-3 overflow-hidden rounded-card bg-primary-container/70 p-4">
        {backButton}
        <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary">
          <Icon name={icon} size={30} className="text-on-primary" />
        </View>
        <View className="flex-1 pr-12">
          <Text accessibilityRole="header" className="font-sans-bold text-title text-on-surface">
            {title}
          </Text>
          {subtitle ? (
            <Text className="font-sans text-caption text-on-surface-variant">{subtitle}</Text>
          ) : null}
        </View>
        <LeavesSprig />
      </View>
    );
  }

  return (
    <View className="flex-row items-center gap-2 py-2">
      {backButton}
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

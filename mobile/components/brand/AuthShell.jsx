import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useBranding } from '../../hooks/useBranding';
import { SafeAreaView } from '../ui/interop';
import { BrandLogo, CityPhoto, Fade, LeavesCorner, Waves } from './Brand';

/**
 * Layout of login.jpeg, shared by login and sign-up: photo of the city on top with the logo
 * and the slogan, then a white card with green waves at the bottom.
 */
export function AuthShell({ title, subtitle, children }) {
  const branding = useBranding();
  const tagline = branding.appTagline?.trim();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-8"
        keyboardShouldPersistTaps="handled"
      >
        <View className="h-[330px] overflow-hidden">
          <CityPhoto url={branding.cityBackgroundUrl} />
          <Fade className="absolute inset-x-0 top-0 h-[80%]" />
          <LeavesCorner corner="top-left" size={120} />
          <SafeAreaView edges={['top']} className="items-center pt-2">
            <BrandLogo width={170} />
            {tagline ? (
              <Text className="mt-1 text-center font-sans-bold text-body italic text-brand dark:text-on-surface">
                {tagline}
              </Text>
            ) : null}
          </SafeAreaView>
        </View>

        <View className="-mt-12 mx-4 overflow-hidden rounded-[32px] bg-surface shadow-xl shadow-black/15 dark:border dark:border-divider dark:shadow-none">
          <View className="gap-4 px-5 pb-24 pt-6">
            <View className="items-center gap-1">
              <Text
                accessibilityRole="header"
                className="text-center font-sans-bold text-title text-on-surface"
              >
                {title}
              </Text>
              {subtitle ? (
                <Text className="text-center font-sans text-body text-on-surface-variant">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {children}
          </View>
          <Waves className="absolute inset-x-0 bottom-0 h-16 opacity-90" />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** "──── ¿No tienes cuenta? ────" */
export function Divider({ label }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-px flex-1 bg-divider" />
      <Text className="font-sans text-body text-on-surface-variant">{label}</Text>
      <View className="h-px flex-1 bg-divider" />
    </View>
  );
}

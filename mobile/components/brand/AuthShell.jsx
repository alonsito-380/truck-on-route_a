import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useBranding } from '../../hooks/useBranding';
import { SafeAreaView } from '../ui/interop';
import { BrandLogo, CityPhoto, Fade, LeavesCorner, Tagline, Waves } from './Brand';

// The photo takes at most this share of the screen, so the whole login fits in ~800 dp.
const HEADER_SHARE = 0.3;
const HEADER_MAX = 270;

/**
 * Layout of login.jpeg, shared by login and sign-up: photo of the city on top with the logo
 * and the slogan, then a card with green waves at the bottom. Compact, so the login fits
 * without scrolling on a normal phone; with large text (or the sign-up form) it scrolls.
 * In dark mode the card is a translucent deep green that starts lower, so the photo shows.
 */
export function AuthShell({ title, subtitle, children }) {
  const branding = useBranding();
  const { height, fontScale } = useWindowDimensions();
  const headerHeight = Math.min(HEADER_MAX, Math.round(height * HEADER_SHARE));
  // Smaller logo on short screens; with large text there is scroll anyway.
  const logoWidth = Math.max(96, Math.min(132, Math.round(headerHeight * 0.48)));
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-4"
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ height: headerHeight }} className="overflow-hidden">
          <CityPhoto url={branding.cityBackgroundUrl} />
          <Fade className="absolute inset-x-0 top-0 h-[80%] dark:h-[62%] dark:opacity-80" />
          <LeavesCorner corner="top-left" size={100} />
          <SafeAreaView edges={['top']} className="items-center">
            <BrandLogo width={logoWidth} />
            {fontScale <= 1.3 ? (
              <Tagline text={branding.appTagline} className="text-caption" />
            ) : null}
          </SafeAreaView>
        </View>

        <View className="-mt-8 mx-4 overflow-hidden rounded-[28px] bg-surface shadow-xl shadow-black/15 dark:-mt-4 dark:border dark:border-white/10 dark:bg-brand/80 dark:shadow-none">
          <View className="gap-2.5 px-5 pb-9 pt-4">
            <View className="items-center">
              <Text
                accessibilityRole="header"
                className="text-center font-sans-bold text-heading text-on-surface"
              >
                {title}
              </Text>
              {subtitle ? (
                <Text className="text-center font-sans text-caption text-on-surface-variant dark:text-on-surface">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {children}
          </View>
          <Waves className="absolute inset-x-0 bottom-0 h-8 opacity-90 dark:opacity-60" />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** "──── ¿No tienes cuenta? ────" */
export function Divider({ label }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-px flex-1 bg-divider dark:bg-white/20" />
      <Text className="font-sans text-caption text-on-surface-variant dark:text-on-surface">
        {label}
      </Text>
      <View className="h-px flex-1 bg-divider dark:bg-white/20" />
    </View>
  );
}

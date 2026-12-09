import { BlurTargetView, BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBranding } from '../../hooks/useBranding';
import { BrandLogo, CityPhoto, Fade, Tagline } from './Brand';

// Login and sign-up look the same in light and dark mode: fixed colors, not theme tokens.
export const GLASS = {
  deepGreen: '#0B2E1A',
  forest: '#1B6B3A',
  link: 'text-[#A8E6B8]',
  placeholder: '#5B6A60',
};

/**
 * Login and sign-up in "glassmorphism": the photo of the city covers the whole screen (also
 * behind the status bar), white logo and slogan over the sky, and a frosted glass card in the
 * lower half. The card blurs the photo with expo-blur (Android 12+ and iOS); elsewhere it is
 * white at 18 % with a white border, still readable thanks to the dark green gradient.
 */
export function AuthShell({ title, subtitle, children }) {
  const branding = useBranding();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const background = useRef(null);
  // About 17 % of the screen: the whole login fits in ~800 dp; with large text it scrolls.
  const logoWidth = Math.max(104, Math.min(150, Math.round(height * 0.17)));

  return (
    <View className="flex-1 bg-[#0B2E1A]">
      <StatusBar style="light" translucent backgroundColor="transparent" />
      <BlurTargetView ref={background} style={StyleSheet.absoluteFill}>
        <CityPhoto url={branding.cityBackgroundUrl} />
        {/* A light shade under the logo and the dark green gradient (85 %) under the card. */}
        <Fade color="#000000" opacity={0.3} className="absolute inset-x-0 top-0 h-[38%]" />
        <Fade
          color={GLASS.deepGreen}
          opacity={0.85}
          flip
          className="absolute inset-x-0 bottom-0 h-[62%]"
        />
      </BlurTargetView>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            paddingTop: insets.top + 8,
            paddingBottom: insets.bottom + 12,
          }}
          contentContainerClassName="justify-between gap-4 px-4"
          keyboardShouldPersistTaps="handled"
        >
          <View className="items-center gap-1">
            <BrandLogo width={logoWidth} variant="white" />
            <Tagline text={branding.appTagline} variant="white" className="text-body" />
          </View>

          <View className="overflow-hidden rounded-[28px] border border-white/30 shadow-lg shadow-black/30">
            <BlurView
              blurTarget={background}
              blurMethod="dimezisBlurViewSdk31Plus"
              intensity={35}
              tint="light"
              style={StyleSheet.absoluteFill}
            />
            <View className="absolute inset-0 bg-white/15" />
            <View className="gap-2.5 px-5 pb-5 pt-4">
              <View className="items-center">
                <Text
                  accessibilityRole="header"
                  style={styles.shadow}
                  className="text-center font-sans-bold text-heading text-white"
                >
                  {title}
                </Text>
                {subtitle ? (
                  <Text
                    style={styles.shadow}
                    className="text-center font-sans text-caption text-white"
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              {children}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** "──── ¿No tienes cuenta? ────" in white. */
export function Divider({ label }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-px flex-1 bg-white/40" />
      <Text style={styles.shadow} className="font-sans text-caption text-white">
        {label}
      </Text>
      <View className="h-px flex-1 bg-white/40" />
    </View>
  );
}

/** Notice or error inside the glass card, with fixed colors (same in both themes). */
export function GlassMessage({ tone = 'danger', children, onClose }) {
  const box = tone === 'warning' ? 'bg-[#FFF0D6]' : 'bg-[#F9DEDC]';
  const text = tone === 'warning' ? 'text-[#7A4A00]' : 'text-[#B3261E]';
  return (
    <View
      accessibilityRole="alert"
      className={`flex-row items-center gap-2 rounded-2xl p-3 ${box}`}
    >
      <Text className={`flex-1 font-sans text-caption ${text}`}>{children}</Text>
      {onClose ? (
        <Text
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar aviso"
          className={`min-h-[44px] min-w-[44px] text-center font-sans-bold text-heading leading-[44px] ${text}`}
        >
          ×
        </Text>
      ) : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  shadow: {
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 1 },
  },
});

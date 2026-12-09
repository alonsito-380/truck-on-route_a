import { BlurTargetView, BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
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
import { BrandLogo, Fade, FullScreenPhoto, Tagline, useFullScreenHeight } from './Brand';

// Login and sign-up look the same in light and dark mode: fixed colors, not theme tokens.
export const GLASS = {
  deepGreen: '#0B2E1A',
  forest: '#1B6B3A',
  accent: '#4CAF50',
  link: 'text-[#A8E6B8]',
  placeholder: '#5B6A60',
  // Dark green tint of the card: over the blur, and stronger where Android cannot blur.
  // 0.65 (not 0.6) so the #A8E6B8 links also pass AA where the photo is white.
  tintWithBlur: 0.65,
  tintWithoutBlur: 0.75,
  // Lower gradient under the card: #0B2E1A up to 85 %.
  gradient: 0.85,
};

// expo-blur's Android blur (dimezisBlurViewSdk31Plus) needs Android 12 (API 31) or newer.
export const canBlur = Platform.OS !== 'android' || Number(Platform.Version) >= 31;

/** The card rises a little and fades in when the screen opens (skipped with reduce motion). */
function useEntrance() {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let active = true;
    Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.())
      .catch(() => false)
      .then((reduce) => {
        if (!active) return;
        if (reduce) progress.setValue(1);
        else
          Animated.timing(progress, { toValue: 1, duration: 500, useNativeDriver: true }).start();
      });
    return () => {
      active = false;
    };
  }, [progress]);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [28, 0] });
  return { opacity: progress, transform: [{ translateY }] };
}

/**
 * Login and sign-up in "glassmorphism": the photo of the city covers the whole screen, edge to
 * edge (also behind the status and navigation bars), white logo and slogan over the sky, and a
 * frosted glass card in the lower half with a dark green tint so white text passes AA.
 * `compact` (sign-up): logo at 80 % and no slogan, so the longer form fits in ~800 dp.
 */
export function AuthShell({ title, subtitle, children, compact = false }) {
  const branding = useBranding();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const fullHeight = useFullScreenHeight();
  const background = useRef(null);
  const entrance = useEntrance();
  // About 17 % of the screen in the login, 80 % of that in the sign-up.
  const loginLogo = Math.max(104, Math.min(150, Math.round(height * 0.17)));
  const logoWidth = compact ? Math.round(loginLogo * 0.8) : loginLogo;
  const tint = canBlur ? GLASS.tintWithBlur : GLASS.tintWithoutBlur;

  return (
    <View className="flex-1 bg-[#0B2E1A]">
      <StatusBar style="light" translucent backgroundColor="transparent" />
      <BlurTargetView ref={background} style={[styles.full, { height: fullHeight }]}>
        <FullScreenPhoto url={branding.cityBackgroundUrl}>
          {/* Black 30 % → 0 at the top for the white logo; #0B2E1A 85 % at the bottom. */}
          <Fade testID="fade-top" color="#000000" opacity={0.3} extent={0.4} />
          <Fade
            testID="fade-bottom"
            color={GLASS.deepGreen}
            opacity={GLASS.gradient}
            extent={1}
            from="bottom"
          />
        </FullScreenPhoto>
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
          contentContainerClassName={`justify-between px-4 ${compact ? 'gap-3' : 'gap-4'}`}
          keyboardShouldPersistTaps="handled"
        >
          {/* Sign-up: the logo is centered between the status bar and the card. */}
          <View className={`items-center gap-1 ${compact ? 'flex-1 justify-center' : ''}`}>
            <BrandLogo width={logoWidth} variant="white" />
            {compact ? null : (
              <Tagline text={branding.appTagline} variant="white" className="text-body" />
            )}
          </View>

          <Animated.View
            style={entrance}
            className="overflow-hidden rounded-[28px] border border-white/30 shadow-lg shadow-black/40"
          >
            {canBlur ? (
              <BlurView
                testID="glass-blur"
                blurTarget={background}
                blurMethod="dimezisBlurViewSdk31Plus"
                intensity={40}
                tint="dark"
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View
              testID="glass-tint"
              style={[StyleSheet.absoluteFill, { backgroundColor: GLASS.deepGreen, opacity: tint }]}
            />
            {/* Green accent: a bright line with a soft glow along the top edge. */}
            <View className="absolute inset-x-8 top-0 h-[3px] rounded-full bg-[#4CAF50] shadow-md shadow-[#4CAF50]" />
            <View className={`px-5 pb-5 ${compact ? 'gap-2 pt-3' : 'gap-2.5 pt-4'}`}>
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
          </Animated.View>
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
  full: { position: 'absolute', top: 0, left: 0, right: 0, margin: 0, padding: 0 },
  shadow: {
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 1 },
  },
});

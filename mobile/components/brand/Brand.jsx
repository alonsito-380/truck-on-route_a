import { LinearGradient } from 'expo-linear-gradient';
import { useColorScheme } from 'nativewind';
import { Dimensions, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useThemeColors } from '../../hooks/useThemePreference';

const LOGO = require('../../assets/images/logo.png');
// Same logo with the letters in light green, for the dark theme (contrast AA on dark photos).
const LOGO_DARK = require('../../assets/images/logo-dark.png');
// White letters with the soft shadow of the photo screens (login, sign-up).
const LOGO_WHITE = require('../../assets/images/logo-white.png');
const CITY_PHOTO = require('../../assets/images/city-background.jpg');
const LEAVES_CORNER = require('../../assets/images/leaves-corner.png');
const LEAVES_SPRIG = require('../../assets/images/leaves-sprig.png');
const WAVES = require('../../assets/images/waves.png');

// Same image on the splash and the login: the green truck with leaves and "Truck On Route".
const LOGO_RATIO = 720 / 764;

/**
 * Main logo (truck + leaves + "Truck On Route"). `variant`: 'auto' (light letters in dark
 * mode), 'color' (always green letters) or 'white' (white letters, for the photo screens).
 */
export function BrandLogo({ width = 220, variant = 'auto' }) {
  const dark = useColorScheme().colorScheme === 'dark';
  const sources = { color: LOGO, white: LOGO_WHITE, auto: dark ? LOGO_DARK : LOGO };
  return (
    <Image
      source={sources[variant] ?? sources.auto}
      style={{ width, height: width / LOGO_RATIO }}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Truck On Route"
      accessibilityIgnoresInvertColors
    />
  );
}

/**
 * Height that also covers the status and navigation bars (edge to edge). The width is never
 * measured: the screen width some Android phones report differs from the window's by a few
 * pixels and left a gray strip, so the photo is anchored to both sides instead.
 */
export function useFullScreenHeight() {
  const window = useWindowDimensions();
  return Math.max(Dimensions.get('screen').height, window.height);
}

/**
 * Photo covering the whole screen edge to edge: left 0, right 0, width 100 %, cover, no margin
 * or padding in its container.
 */
export function FullScreenPhoto({ url, children }) {
  const height = useFullScreenHeight();
  return (
    <View testID="city-photo" pointerEvents="none" style={[styles.full, { height }]}>
      <Image
        source={url ? { uri: url } : CITY_PHOTO}
        defaultSource={CITY_PHOTO}
        testID="city-photo-image"
        resizeMode="cover"
        style={styles.cover}
        accessibilityIgnoresInvertColors
        importantForAccessibility="no-hide-descendants"
        accessible={false}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  full: { position: 'absolute', top: 0, left: 0, right: 0, margin: 0, padding: 0 },
  cover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    margin: 0,
  },
  // Real bold italic face: Android clips the synthetic italic of a custom font at the end.
  tagline: {
    fontFamily: 'AtkinsonHyperlegible_700Bold_Italic',
    fontStyle: 'normal',
    alignSelf: 'stretch',
    paddingHorizontal: 12,
    paddingRight: 16,
  },
});

/** Photo of the city (CITY_BACKGROUND_URL, or the one bundled with the app). */
export function CityPhoto({ url, className = 'absolute inset-0' }) {
  return (
    <Image
      source={url ? { uri: url } : CITY_PHOTO}
      defaultSource={CITY_PHOTO}
      resizeMode="cover"
      className={className}
      accessibilityIgnoresInvertColors
      importantForAccessibility="no-hide-descendants"
      accessible={false}
    />
  );
}

/** '#0B2E1A' + 0.85 → 'rgba(11,46,26,0.85)'. */
function rgba(hex, alpha) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Gradient over the photo, from `color` at `opacity` to transparent, so text and the logo stay
 * readable. It is a LinearGradient with absoluteFill (left/right/top/bottom 0, never a fixed
 * width): it always covers the whole width, and `extent` (0–1) says how far down (from 'top')
 * or up (from 'bottom') it reaches. `color` defaults to the theme's background.
 */
export function Fade({ color, opacity = 1, extent = 0.5, from = 'top', testID }) {
  const colors = useThemeColors();
  const tint = color ?? colors.background;
  // Same curve as before: full color, 85 % at a little over half of the extent, then nothing.
  const stops = [rgba(tint, opacity), rgba(tint, opacity * 0.85), rgba(tint, 0)];
  const at = [0, extent * 0.55, extent];
  const fromBottom = from === 'bottom';
  return (
    <LinearGradient
      testID={testID}
      pointerEvents="none"
      colors={fromBottom ? [...stops].reverse() : stops}
      locations={fromBottom ? at.map((x) => 1 - x).reverse() : at}
      // absoluteFill, not absoluteFillObject: React Native 0.88 no longer has the latter.
      style={StyleSheet.absoluteFill}
      importantForAccessibility="no-hide-descendants"
      accessible={false}
    />
  );
}

const decoration = { importantForAccessibility: 'no-hide-descendants', accessible: false };

/** Leaves in a corner of the screen (decorative). */
export function LeavesCorner({
  corner = 'top-left',
  size = 150,
  className = 'absolute dark:opacity-70',
}) {
  const flips = {
    'top-left': [],
    'top-right': [{ scaleX: -1 }],
    'bottom-left': [{ scaleY: -1 }],
    'bottom-right': [{ scaleX: -1 }, { scaleY: -1 }],
  };
  const [vertical, horizontal] = corner.split('-');
  return (
    <Image
      source={LEAVES_CORNER}
      pointerEvents="none"
      className={className}
      style={{
        width: size,
        height: size,
        [vertical]: 0,
        [horizontal]: 0,
        transform: flips[corner],
      }}
      {...decoration}
    />
  );
}

/** Small sprig for the header cards (decorative). */
export function LeavesSprig({ className = 'absolute -right-2 -top-1 h-20 w-20 opacity-90' }) {
  return <Image source={LEAVES_SPRIG} pointerEvents="none" className={className} {...decoration} />;
}

/** Green waves along the bottom edge (decorative). */
export function Waves({ className = 'absolute inset-x-0 bottom-0 h-24' }) {
  return (
    <View pointerEvents="none" className={className} {...decoration}>
      <Image source={WAVES} resizeMode="stretch" className="h-full w-full" />
    </View>
  );
}

// A dark halo in dark mode and a light one in light mode keep the slogan readable on the photo.
const HALO = {
  dark: {
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 1 },
  },
  light: {
    textShadowColor: 'rgba(255,255,255,0.9)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 0 },
  },
};

/**
 * The slogan (APP_TAGLINE) under the logo; nothing when it is empty. Never truncated: no
 * numberOfLines or fixed height, extra side padding, and two lines when it does not fit.
 */
export function Tagline({ text, className = 'text-body', variant = 'auto' }) {
  const dark = useColorScheme().colorScheme === 'dark';
  const value = text?.trim();
  if (!value) return null;
  // 'white' (photo screens) and 'color' (splash) look the same in both themes.
  const onPhoto = variant === 'white' || (variant === 'auto' && dark);
  const colorClass =
    variant === 'white'
      ? 'text-white'
      : variant === 'color'
        ? 'text-[#14532D]'
        : 'text-brand dark:text-on-primary-container';
  return (
    <Text
      style={[styles.tagline, onPhoto ? HALO.dark : HALO.light]}
      className={`text-center ${colorClass} ${className}`}
    >
      {value}
    </Text>
  );
}

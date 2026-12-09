import { useColorScheme } from 'nativewind';
import { Image, Text, View } from 'react-native';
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
const FADE = require('../../assets/images/fade.png');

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

/**
 * Fade from the theme's background (top) to transparent (bottom), so text and the logo stay
 * readable over the photo. `flip` fades from the bottom instead; `color` fixes the tint
 * (screens that look the same in both themes).
 */
export function Fade({
  className = 'absolute inset-x-0 top-0 h-1/2',
  flip = false,
  color,
  opacity = 1,
}) {
  const colors = useThemeColors();
  return (
    <Image
      source={FADE}
      resizeMode="stretch"
      className={className}
      style={{
        tintColor: color ?? colors.background,
        opacity,
        transform: flip ? [{ scaleY: -1 }] : undefined,
      }}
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

/** The slogan (APP_TAGLINE) under the logo; nothing when it is empty. */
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
      style={[{ fontWeight: '700', fontStyle: 'italic' }, onPhoto ? HALO.dark : HALO.light]}
      className={`text-center ${colorClass} ${className}`}
    >
      {value}
    </Text>
  );
}

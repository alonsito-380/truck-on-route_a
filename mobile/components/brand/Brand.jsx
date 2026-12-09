import { Image, View } from 'react-native';
import { useThemeColors } from '../../hooks/useThemePreference';

const LOGO = require('../../assets/images/logo.png');
const CITY_PHOTO = require('../../assets/images/city-background.jpg');
const LEAVES_CORNER = require('../../assets/images/leaves-corner.png');
const LEAVES_SPRIG = require('../../assets/images/leaves-sprig.png');
const WAVES = require('../../assets/images/waves.png');
const FADE = require('../../assets/images/fade.png');

// Same image on the splash and the login: the green truck with leaves and "Truck On Route".
const LOGO_RATIO = 720 / 764;

/** Main logo (truck + leaves + "Truck On Route"). `width` in dp. */
export function BrandLogo({ width = 220 }) {
  return (
    <Image
      source={LOGO}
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
 * readable over the photo. `flip` fades from the bottom instead.
 */
export function Fade({ className = 'absolute inset-x-0 top-0 h-1/2', flip = false }) {
  const colors = useThemeColors();
  return (
    <Image
      source={FADE}
      resizeMode="stretch"
      className={className}
      style={{ tintColor: colors.background, transform: flip ? [{ scaleY: -1 }] : undefined }}
      importantForAccessibility="no-hide-descendants"
      accessible={false}
    />
  );
}

const decoration = { importantForAccessibility: 'no-hide-descendants', accessible: false };

/** Leaves in a corner of the screen (decorative). */
export function LeavesCorner({ corner = 'top-left', size = 150 }) {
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
      className="absolute dark:opacity-70"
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

import { ActivityIndicator, Text, View } from 'react-native';
import { BRANDING_DEFAULTS } from '../../services/branding';
import { BrandLogo, CityPhoto, Fade, LeavesCorner, LeavesSprig, Waves } from './Brand';

/**
 * Loading screen of splash.jpeg: photo of the city, logo, slogan and "Cargando…". Only shown
 * when the app opens, while the saved session and /config/public load (app/_layout.jsx).
 * It draws with the system font: the app font may still be loading.
 */
export function AppSplash({ branding = BRANDING_DEFAULTS }) {
  const tagline = branding.appTagline?.trim();
  return (
    <View
      className="flex-1 bg-background"
      accessibilityLabel="Cargando Truck On Route"
      accessibilityLiveRegion="polite"
    >
      <CityPhoto
        url={branding.cityBackgroundUrl}
        className="absolute inset-x-0 bottom-0 top-[30%]"
      />
      <Fade className="absolute inset-x-0 top-[30%] h-[28%]" />
      <LeavesCorner corner="top-left" size={170} />

      <View className="flex-1 items-center px-8 pt-[22%]">
        <BrandLogo width={230} />
        {tagline ? (
          <Text
            style={{ fontWeight: '700', fontStyle: 'italic' }}
            className="mt-3 text-center text-heading text-brand dark:text-on-surface"
          >
            {tagline}
          </Text>
        ) : null}
      </View>

      <View className="mb-28 items-center gap-2">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-black/25">
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
        <Text
          style={{
            fontWeight: '700',
            textShadowColor: 'rgba(0,0,0,0.6)',
            textShadowRadius: 6,
          }}
          className="text-body text-white"
        >
          Cargando…
        </Text>
      </View>

      <Waves className="absolute inset-x-0 bottom-0 h-28" />
      <LeavesSprig className="absolute bottom-6 left-3 h-20 w-20" />
    </View>
  );
}

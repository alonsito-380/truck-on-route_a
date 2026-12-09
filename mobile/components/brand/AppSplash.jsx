import { useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AccessibilityInfo, Animated, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SPLASH_FINISH_MS, splashProgress } from '../../constants/splash';
import { BRANDING_DEFAULTS } from '../../services/branding';
import {
  BrandLogo,
  Fade,
  FullScreenPhoto,
  LeavesCorner,
  LeavesSprig,
  Tagline,
  Waves,
} from './Brand';

const TICK_MS = 30;

/**
 * Counts from 0 to 100 % while the app opens: at least SPLASH_MIN_MS, stopping at 99 % until
 * `ready`; at 100 % it calls `onDone` once.
 */
export function useSplashProgress(ready, onDone) {
  const [percent, setPercent] = useState(0);
  const startedAt = useRef(null);
  const readyRef = useRef(ready);
  const doneRef = useRef(onDone);

  useEffect(() => {
    readyRef.current = ready;
    doneRef.current = onDone;
  }, [ready, onDone]);

  useEffect(() => {
    startedAt.current = Date.now();
    let finishTimer;
    const timer = setInterval(() => {
      const next = splashProgress(Date.now() - startedAt.current, readyRef.current);
      setPercent(next);
      if (next === 100) {
        clearInterval(timer);
        finishTimer = setTimeout(() => doneRef.current?.(), SPLASH_FINISH_MS);
      }
    }, TICK_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(finishTimer);
    };
  }, []);

  return percent;
}

/** Logo that appears with a fade and a small zoom (skipped with "reduce motion"). */
function AnimatedLogo() {
  const [appear] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let active = true;
    Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.())
      .catch(() => false)
      .then((reduce) => {
        if (!active) return;
        if (reduce) appear.setValue(1);
        else Animated.timing(appear, { toValue: 1, duration: 900, useNativeDriver: true }).start();
      });
    return () => {
      active = false;
    };
  }, [appear]);
  const scale = appear.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });
  return (
    <Animated.View style={{ opacity: appear, transform: [{ scale }] }}>
      <BrandLogo width={220} variant="color" />
    </Animated.View>
  );
}

const SHADOW = { textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 5 };

/** Green bar with the percentage in its center and "Cargando…" below. */
function ProgressBar({ percent }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Cargando"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      className="w-64 items-center gap-2"
    >
      <View className="h-8 w-full justify-center overflow-hidden rounded-full border-2 border-white/80 bg-black/35">
        <View className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${percent}%` }} />
        <Text style={[{ fontWeight: '700' }, SHADOW]} className="text-center text-body text-white">
          {`${percent}%`}
        </Text>
      </View>
      <Text style={[{ fontWeight: '700' }, SHADOW]} className="text-body text-white">
        Cargando…
      </Text>
    </View>
  );
}

/**
 * Loading screen of splash.jpeg: photo of the city, logo, slogan and the progress. Only shown
 * when the app opens (app/_layout.jsx), for at least SPLASH_MIN_MS and until `ready`. It looks
 * the same in light and dark mode.
 */
export function AppSplash({ branding = BRANDING_DEFAULTS, ready = false, onDone }) {
  const percent = useSplashProgress(ready, onDone);
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-[#F3F7F3]">
      {/* Edge to edge: the photo also covers the status bar; only the content keeps margins. */}
      <StatusBar style="dark" translucent backgroundColor="transparent" />
      <FullScreenPhoto url={branding.cityBackgroundUrl}>
        <Fade testID="fade-top" color="#F3F7F3" extent={0.58} />
      </FullScreenPhoto>
      <LeavesCorner corner="top-left" size={170} className="absolute" />

      <View style={{ paddingTop: insets.top }} className="flex-1 items-center px-8">
        <View className="h-[14%]" />
        <AnimatedLogo />
        <Tagline text={branding.appTagline} variant="color" className="mt-3 text-heading" />
      </View>

      <View className="mb-32 items-center">
        <ProgressBar percent={percent} />
      </View>

      <Waves className="absolute inset-x-0 bottom-0 h-28" />
      <LeavesSprig className="absolute bottom-6 left-3 h-20 w-20" />
    </View>
  );
}

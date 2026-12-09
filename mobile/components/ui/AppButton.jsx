import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Icon } from './Icon';

const VARIANTS = {
  primary: {
    box: 'bg-primary shadow-md shadow-black/20 dark:shadow-none',
    text: 'text-on-primary',
  },
  outline: { box: 'border-2 border-primary bg-surface', text: 'text-primary' },
  secondary: { box: 'bg-primary-container', text: 'text-on-primary-container' },
  danger: { box: 'bg-danger', text: 'text-surface' },
  ghost: { box: 'bg-transparent', text: 'text-primary' },
  // Glass screens (login, sign-up): fixed colors, the same in both themes.
  forest: { box: 'bg-[#1B6B3A] shadow-md shadow-black/30', text: 'text-white' },
  glass: { box: 'border-2 border-white bg-transparent', text: 'text-white' },
};

/**
 * Full-width 56 dp (52 dp with `compact`) pill button with a verb as label ("Iniciar sesión", "Guardar cambios").
 * While `loading` it keeps its size and shows a spinner inside (no full-screen loader).
 */
export function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  iconRight,
  compact = false,
  loading = false,
  disabled = false,
  // Looks off but still answers the press (the screen explains what is missing).
  dimmed = false,
  className = '',
  accessibilityHint,
}) {
  const style = VARIANTS[variant] ?? VARIANTS.primary;
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      className={`${compact ? 'min-h-[52px]' : 'min-h-control'} flex-row items-center justify-center rounded-full px-6 ${style.box} ${
        (disabled || dimmed) && !loading ? 'opacity-50' : 'active:opacity-80'
      } ${className}`}
    >
      {loading ? (
        <ActivityIndicator className={style.text} accessibilityLabel="Cargando" />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon ? <Icon name={icon} className={style.text} /> : null}
          <Text className={`font-sans-bold text-label ${style.text}`}>{label}</Text>
          {iconRight ? <Icon name={iconRight} className={style.text} /> : null}
        </View>
      )}
    </Pressable>
  );
}

import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Icon } from './Icon';

const VARIANTS = {
  primary: { box: 'bg-primary', text: 'text-on-primary' },
  secondary: { box: 'bg-surface-variant border border-outline', text: 'text-primary' },
  danger: { box: 'bg-danger', text: 'text-surface' },
  ghost: { box: 'bg-transparent', text: 'text-primary' },
};

/** Full-width 56 dp button with a verb as label ("Crear cuenta", "Guardar cambios"). */
export function AppButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  className = '',
  accessibilityHint,
}) {
  const style = VARIANTS[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      className={`min-h-control flex-row items-center justify-center rounded-control px-5 ${style.box} ${
        inactive ? 'opacity-50' : 'active:opacity-80'
      } ${className}`}
    >
      {loading ? (
        <ActivityIndicator className={style.text} />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon ? <Icon name={icon} className={style.text} /> : null}
          <Text className={`font-sans-bold text-label ${style.text}`}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

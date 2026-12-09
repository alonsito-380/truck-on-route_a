import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Icon } from './Icon';

// Fixed colors of the glass fields (login and sign-up look the same in both themes).
const GLASS_PLACEHOLDER = '#5B6A60';

const LOOKS = {
  // Label above, 56 dp, theme colors.
  default: {
    box: 'min-h-control rounded-control bg-surface px-3',
    border: 'border border-divider',
    input: 'min-h-control text-on-surface',
    iconBox: 'mr-2',
    icon: 'text-primary',
    eye: 'text-on-surface-variant',
    error: 'text-danger',
    hint: 'text-on-surface-variant',
  },
  // Rounded 52 dp field with the icon inside, theme colors.
  pill: {
    box: 'min-h-[52px] rounded-full bg-surface-variant/60 px-2.5',
    border: 'border border-divider',
    input: 'min-h-[50px] text-on-surface',
    iconBox: 'mr-2.5 h-8 w-8 items-center justify-center rounded-full bg-primary-container',
    icon: 'text-primary',
    eye: 'text-on-surface-variant',
    error: 'text-danger',
    hint: 'text-on-surface-variant',
  },
  // Over the glass card: white at 90 %, green icons, gray placeholder, light error text.
  glass: {
    box: 'min-h-[52px] rounded-full bg-white/90 px-2.5',
    border: 'border border-white/60',
    input: 'min-h-[50px] text-[#16211A]',
    iconBox: 'mr-2.5 h-8 w-8 items-center justify-center rounded-full bg-[#4CAF50]/20',
    icon: 'text-[#1B6B3A]',
    eye: 'text-[#48554C]',
    error: 'text-[#FFD9D6]',
    hint: 'text-white',
  },
};

/**
 * Text field. By default the label is visible above; `pill` and `glass` (login and sign-up)
 * draw a rounded field with the icon inside and the label as placeholder, still announced to
 * screen readers. `dense` makes it 48 dp (sign-up). The error is written below. Passwords
 * get an eye button.
 */
export function TextField({
  label,
  icon,
  error,
  secure = false,
  hint,
  pill = false,
  glass = false,
  dense = false,
  placeholder,
  ...inputProps
}) {
  const [hidden, setHidden] = useState(secure);
  const look = LOOKS[glass ? 'glass' : pill ? 'pill' : 'default'];
  const inside = glass || pill;
  // One min-height class only: two of them would not win by order.
  const box = dense ? look.box.replace(/min-h-\S+/, 'min-h-[48px]') : look.box;
  const borderClass = error ? 'border-2 border-danger' : look.border;
  return (
    <View className="gap-1.5">
      {inside ? null : <Text className="font-sans-bold text-label text-on-surface">{label}</Text>}
      <View className={`flex-row items-center ${box} ${borderClass}`}>
        {icon ? (
          <View className={look.iconBox}>
            <Icon name={icon} size={inside ? 18 : 24} className={look.icon} />
          </View>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          secureTextEntry={hidden}
          placeholder={inside ? (placeholder ?? label) : placeholder}
          {...(glass
            ? { placeholderTextColor: GLASS_PLACEHOLDER }
            : { placeholderClassName: 'text-on-surface-variant' })}
          className={`${dense ? look.input.replace(/min-h-\S+/, 'min-h-[46px]') : look.input} flex-1 font-sans text-body`}
          {...inputProps}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar contraseña' : 'Ocultar contraseña'}
            className="min-h-[44px] min-w-[44px] items-center justify-center"
          >
            <Icon name={hidden ? 'visibility-off' : 'visibility'} className={look.eye} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View className="flex-row items-center gap-1 px-2" accessibilityLiveRegion="polite">
          <Icon name="error-outline" size={18} className={look.error} />
          <Text className={`flex-1 font-sans-bold text-caption ${look.error}`}>{error}</Text>
        </View>
      ) : hint ? (
        <Text className={`px-2 font-sans text-caption ${look.hint}`}>{hint}</Text>
      ) : null}
    </View>
  );
}

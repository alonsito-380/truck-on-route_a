import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Icon } from './Icon';

/**
 * Text field. By default the label is visible above; `pill` (login and sign-up, as in
 * login.jpeg) draws a rounded field with the icon inside and the label as placeholder, still
 * announced to screen readers. The error is always written below. Passwords get an eye button.
 */
export function TextField({
  label,
  icon,
  error,
  secure = false,
  hint,
  pill = false,
  placeholder,
  ...inputProps
}) {
  const [hidden, setHidden] = useState(secure);
  const borderClass = error ? 'border-2 border-danger' : 'border border-divider';
  const shape = pill
    ? 'rounded-full bg-surface-variant/60 px-4'
    : 'rounded-control bg-surface px-3';
  return (
    <View className="gap-1.5">
      {pill ? null : <Text className="font-sans-bold text-label text-on-surface">{label}</Text>}
      <View className={`min-h-control flex-row items-center ${shape} ${borderClass}`}>
        {icon ? (
          <View
            className={
              pill
                ? 'mr-3 h-9 w-9 items-center justify-center rounded-full bg-primary-container'
                : 'mr-2'
            }
          >
            <Icon name={icon} className="text-primary" />
          </View>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          secureTextEntry={hidden}
          placeholder={pill ? (placeholder ?? label) : placeholder}
          placeholderClassName="text-on-surface-variant"
          className="min-h-control flex-1 font-sans text-body text-on-surface"
          {...inputProps}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar contraseña' : 'Ocultar contraseña'}
            className="min-h-touch min-w-touch items-center justify-center"
          >
            <Icon
              name={hidden ? 'visibility-off' : 'visibility'}
              className="text-on-surface-variant"
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View className="flex-row items-center gap-1 px-2" accessibilityLiveRegion="polite">
          <Icon name="error-outline" size={18} className="text-danger" />
          <Text className="flex-1 font-sans text-caption text-danger">{error}</Text>
        </View>
      ) : hint ? (
        <Text className="px-2 font-sans text-caption text-on-surface-variant">{hint}</Text>
      ) : null}
    </View>
  );
}

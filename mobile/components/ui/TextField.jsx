import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Icon } from './Icon';

/**
 * Field with a visible label above (the placeholder never replaces it), an icon on the left and
 * the error below. Passwords get a 48 dp "Mostrar" button.
 */
export function TextField({ label, icon, error, secure = false, hint, ...inputProps }) {
  const [hidden, setHidden] = useState(secure);
  const borderClass = error ? 'border-2 border-danger' : 'border border-outline';
  return (
    <View className="gap-1.5">
      <Text className="font-sans-bold text-label text-on-surface">{label}</Text>
      <View
        className={`min-h-control flex-row items-center rounded-control bg-surface px-3 ${borderClass}`}
      >
        {icon ? <Icon name={icon} className="mr-2 text-primary" /> : null}
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          secureTextEntry={hidden}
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
            <Text className="font-sans-bold text-caption text-primary">
              {hidden ? 'Mostrar' : 'Ocultar'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View className="flex-row items-center gap-1" accessibilityLiveRegion="polite">
          <Icon name="error-outline" size={18} className="text-danger" />
          <Text className="flex-1 font-sans text-caption text-danger">{error}</Text>
        </View>
      ) : hint ? (
        <Text className="font-sans text-caption text-on-surface-variant">{hint}</Text>
      ) : null}
    </View>
  );
}

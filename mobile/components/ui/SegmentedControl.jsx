import { Pressable, Text, View } from 'react-native';

/** Choice among a few options (e.g. theme Claro / Oscuro / Sistema), each ≥ 48 dp tall. */
export function SegmentedControl({ label, options, value, onChange }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} className="gap-1.5">
      {label ? <Text className="font-sans-bold text-label text-on-surface">{label}</Text> : null}
      <View className="flex-row gap-1 rounded-control bg-surface-variant p-1">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, checked: selected }}
              className={`min-h-touch flex-1 items-center justify-center rounded-control px-2 ${
                selected ? 'bg-primary' : 'active:bg-surface'
              }`}
            >
              <Text
                className={`font-sans-bold text-caption ${
                  selected ? 'text-on-primary' : 'text-on-surface'
                }`}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

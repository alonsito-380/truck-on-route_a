import { Pressable, Switch, Text, View } from 'react-native';
import { Icon } from './Icon';

/**
 * Row from the settings screen of the old app: icon in a 48 dp circle, title, subtitle and a
 * chevron, or a switch when `toggle` is given ({ value, onChange, disabled? }).
 */
export function ListRow({ icon, title, subtitle, onPress, toggle, danger = false }) {
  const titleClass = danger ? 'text-danger' : 'text-on-surface';
  const circleClass = danger ? 'bg-danger-container' : 'bg-primary-container';
  const iconClass = danger ? 'text-danger' : 'text-on-primary-container';

  const content = (
    <View className="min-h-control flex-row items-center gap-4 py-2">
      <View className={`h-12 w-12 items-center justify-center rounded-full ${circleClass}`}>
        <Icon name={icon} className={iconClass} />
      </View>
      <View className="flex-1">
        <Text className={`font-sans-bold text-body ${titleClass}`}>{title}</Text>
        {subtitle ? (
          <Text className="font-sans text-caption text-on-surface-variant">{subtitle}</Text>
        ) : null}
      </View>
      {toggle ? (
        <Switch
          value={toggle.value}
          onValueChange={toggle.onChange}
          disabled={toggle.disabled}
          accessibilityLabel={title}
          accessibilityHint={subtitle}
        />
      ) : onPress ? (
        <Icon name="chevron-right" className="text-on-surface-variant" />
      ) : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      className="active:opacity-70"
    >
      {content}
    </Pressable>
  );
}

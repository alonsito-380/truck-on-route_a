import { Text, View } from 'react-native';
import { AppButton } from './AppButton';
import { Icon } from './Icon';

/** Icon, title, explanation and an optional action, like "Aún no tienes reportes". */
export function EmptyState({ icon, title, message, actionLabel, onAction }) {
  return (
    <View className="items-center gap-3 rounded-card bg-surface p-6">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-surface-variant">
        <Icon name={icon} size={32} className="text-neutral" />
      </View>
      <Text className="text-center font-sans-bold text-heading text-on-surface">{title}</Text>
      {message ? (
        <Text className="text-center font-sans text-body text-on-surface-variant">{message}</Text>
      ) : null}
      {actionLabel ? (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          variant="secondary"
          className="self-stretch"
        />
      ) : null}
    </View>
  );
}

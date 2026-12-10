import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { api } from '../services/api';
import { AppButton } from './ui/AppButton';
import { Icon } from './ui/Icon';

/** List of every registered colonia (GET /colonias): tap one to choose it. */
export function ColoniaPicker({ onSelect, title = 'Elige tu colonia' }) {
  const colonias = useQuery({ queryKey: ['colonias', 'all'], queryFn: () => api.get('/colonias') });
  const list = Array.isArray(colonias.data) ? colonias.data : [];
  return (
    <View className="gap-2 rounded-card bg-surface p-4 shadow-md shadow-black/10 dark:border dark:border-divider dark:shadow-none">
      <Text accessibilityRole="header" className="font-sans-bold text-heading text-on-surface">
        {title}
      </Text>
      {colonias.isLoading ? (
        <ActivityIndicator accessibilityLabel="Cargando colonias" className="py-4 text-primary" />
      ) : colonias.error ? (
        <View className="gap-2">
          <Text className="font-sans text-body text-danger">{colonias.error.message}</Text>
          <AppButton label="Reintentar" variant="secondary" onPress={() => colonias.refetch()} />
        </View>
      ) : list.length === 0 ? (
        <Text className="font-sans text-body text-on-surface-variant">
          Todavía no hay colonias registradas.
        </Text>
      ) : (
        list.map((colonia) => (
          <Pressable
            key={colonia.id}
            onPress={() => onSelect(colonia)}
            accessibilityRole="button"
            accessibilityLabel={`Elegir ${colonia.name}`}
            className="min-h-touch flex-row items-center gap-3 rounded-control px-2 active:bg-primary-container"
          >
            <Icon name="place" className="text-primary" />
            <Text className="flex-1 font-sans text-body text-on-surface">{colonia.name}</Text>
            <Icon name="chevron-right" className="text-on-surface-variant" />
          </Pressable>
        ))
      )}
    </View>
  );
}

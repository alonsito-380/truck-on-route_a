import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { useDebouncedValue } from '../hooks/useTimers';
import { api } from '../services/api';
import { Icon } from './ui/Icon';

/** 56 dp search bar with results (FR-020). Choosing a result calls onSelect and closes the list. */
export function ColoniaSearch({ onSelect, placeholder = 'Buscar colonia…' }) {
  const [text, setText] = useState('');
  const query = useDebouncedValue(text.trim(), 300);

  const results = useQuery({
    queryKey: ['colonias', 'search', query],
    queryFn: () => api.get(`/colonias/search?q=${encodeURIComponent(query)}`),
    enabled: query.length > 0,
  });

  const choose = (colonia) => {
    setText('');
    onSelect(colonia);
  };

  return (
    <View className="relative z-20">
      <View className="min-h-control flex-row items-center rounded-full bg-surface px-4 shadow-md shadow-black/10 dark:border dark:border-divider dark:shadow-none">
        <Icon name="search" size={26} className="mr-2 text-primary" />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderClassName="text-on-surface-variant"
          accessibilityLabel="Buscar colonia"
          returnKeyType="search"
          className="min-h-control flex-1 font-sans text-body text-on-surface"
        />
        {text ? (
          <Pressable
            onPress={() => setText('')}
            accessibilityRole="button"
            accessibilityLabel="Borrar búsqueda"
            className="min-h-touch min-w-touch items-center justify-center"
          >
            <Icon name="close" className="text-on-surface-variant" />
          </Pressable>
        ) : null}
      </View>

      {query.length > 0 ? (
        <View className="absolute left-0 right-0 top-[62px] overflow-hidden rounded-card bg-surface shadow-md dark:border dark:border-divider dark:shadow-none">
          {results.isLoading ? (
            <ActivityIndicator accessibilityLabel="Buscando" className="p-4 text-primary" />
          ) : results.error ? (
            <Text className="p-4 font-sans text-body text-danger">{results.error.message}</Text>
          ) : results.data?.length === 0 ? (
            <Text className="p-4 font-sans text-body text-on-surface-variant">
              No encontramos esa colonia
            </Text>
          ) : (
            results.data?.map((colonia) => (
              <Pressable
                key={colonia.id}
                onPress={() => choose(colonia)}
                accessibilityRole="button"
                accessibilityLabel={`Ver ${colonia.name}`}
                className="min-h-control flex-row items-center gap-3 border-b border-divider px-4 active:bg-surface-variant"
              >
                <Icon name="place" className="text-primary" />
                <Text className="flex-1 font-sans text-body text-on-surface">{colonia.name}</Text>
              </Pressable>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}

import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from './interop';
import { Icon } from './Icon';

/**
 * Bottom tab bar drawn with classes (no tabBarStyle or color props). Each screen declares
 * `title` and `iconName` in its options. Icon and label are always visible.
 * expo-router 58 passes { state, descriptors, emitter, navigateToTab, insets } to `tabBar`
 * (there is no `navigation` prop), the same as its default BottomTabBar uses.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }) {
  return (
    <SafeAreaView
      edges={['bottom']}
      className="rounded-t-sheet bg-surface shadow-lg shadow-black/10 dark:border-t dark:border-divider dark:shadow-none"
    >
      <View className="flex-row px-2 pb-1 pt-2" accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          if (options.href === null) return null;
          const focused = state.index === index;
          const label = options.title ?? route.name;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              className="min-h-control flex-1 items-center justify-center gap-0.5"
            >
              {/* Active tab: icon inside a light green circle, as in the designs. */}
              <View
                className={`h-11 w-11 items-center justify-center rounded-full ${
                  focused ? 'bg-primary-container' : ''
                }`}
              >
                <Icon
                  name={options.iconName}
                  size={26}
                  className={focused ? 'text-primary' : 'text-on-surface-variant'}
                />
              </View>
              <Text
                maxFontSizeMultiplier={1.5}
                numberOfLines={1}
                className={`font-sans-bold text-caption ${
                  focused ? 'text-primary' : 'text-on-surface-variant'
                }`}
              >
                {label}
              </Text>
              <View className={`h-1 w-6 rounded-full ${focused ? 'bg-primary' : ''}`} />
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

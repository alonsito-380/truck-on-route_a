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
    <SafeAreaView edges={['bottom']} className="border-t border-divider bg-surface">
      <View className="flex-row px-2 pt-2" accessibilityRole="tablist">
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
              className="min-h-control flex-1 items-center justify-center gap-1 pb-1"
            >
              <View
                className={`h-8 w-16 items-center justify-center rounded-full ${
                  focused ? 'bg-primary-container' : ''
                }`}
              >
                <Icon
                  name={options.iconName}
                  className={focused ? 'text-on-primary-container' : 'text-on-surface-variant'}
                />
              </View>
              <Text
                maxFontSizeMultiplier={1.5}
                numberOfLines={1}
                className={`font-sans-bold text-caption ${
                  focused ? 'text-on-surface' : 'text-on-surface-variant'
                }`}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

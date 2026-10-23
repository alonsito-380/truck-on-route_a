import { ScrollView, View } from 'react-native';
import { SafeAreaView } from './interop';

/** Screen background with safe areas. `scroll` wraps the content in a ScrollView. */
export function Screen({ children, scroll = false, edges = ['top'], className = '' }) {
  return (
    <SafeAreaView edges={edges} className="flex-1 bg-background">
      {scroll ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName={`gap-4 px-5 pb-8 pt-2 ${className}`}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View className={`flex-1 ${className}`}>{children}</View>
      )}
    </SafeAreaView>
  );
}

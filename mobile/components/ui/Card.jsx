import { View } from 'react-native';

/** Rounded surface (radius 20). Soft shadow only in the light theme. */
export function Card({ children, className = '' }) {
  return (
    <View className={`rounded-card bg-surface p-5 shadow-sm dark:shadow-none ${className}`}>
      {children}
    </View>
  );
}

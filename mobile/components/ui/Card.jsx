import { View } from 'react-native';

/** Very rounded surface (radius 24) with a soft shadow; a thin border instead in dark mode. */
export function Card({ children, className = '', ...props }) {
  return (
    <View
      className={`rounded-card bg-surface p-5 shadow-md shadow-black/10 dark:border dark:border-divider dark:shadow-none ${className}`}
      {...props}
    >
      {children}
    </View>
  );
}

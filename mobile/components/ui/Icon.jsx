import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { cssInterop } from 'nativewind';

// Lets icons take their color from classes (text-primary), so no color props or inline styles.
cssInterop(MaterialIcons, {
  className: { target: 'style', nativeStyleToProp: { color: true } },
});

/** Material icon, 24 dp by default. Decorative unless an accessibilityLabel is given. */
export function Icon({ name, size = 24, className = 'text-on-surface', accessibilityLabel }) {
  return (
    <MaterialIcons
      name={name}
      size={size}
      className={className}
      accessible={Boolean(accessibilityLabel)}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? 'yes' : 'no-hide-descendants'}
    />
  );
}

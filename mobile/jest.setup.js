// Icon fonts cannot load in Jest; render icons as nothing (their meaning is always in the text).
jest.mock('@expo/vector-icons/MaterialIcons', () => {
  const MaterialIcons = () => null;
  MaterialIcons.glyphMap = {};
  return MaterialIcons;
});

// Safe-area metrics are unknown in Jest; without this mock navigators render nothing.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

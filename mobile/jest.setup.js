// Icon fonts cannot load in Jest; render icons as nothing (their meaning is always in the text).
jest.mock('@expo/vector-icons/MaterialIcons', () => {
  const MaterialIcons = () => null;
  MaterialIcons.glyphMap = {};
  return MaterialIcons;
});

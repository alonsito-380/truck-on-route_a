import { Stack } from 'expo-router';

// Without its own layout the group would be named "(driver)/index" and the role guard in
// app/_layout.jsx would not apply. US5 (T116) turns it into the driver's tabs.
export default function DriverLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

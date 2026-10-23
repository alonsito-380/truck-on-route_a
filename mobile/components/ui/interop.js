// Third-party components that need NativeWind's className support. Import SafeAreaView from
// here so the interop is registered before any screen uses it.
import { cssInterop } from 'nativewind';
import { SafeAreaView } from 'react-native-safe-area-context';

cssInterop(SafeAreaView, { className: 'style' });

export { SafeAreaView };

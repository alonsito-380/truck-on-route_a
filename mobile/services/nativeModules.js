import { requireOptionalNativeModule } from 'expo';

/** True when the native module is in this build. Never throws (unlike requireNativeModule). */
export function hasNativeModule(name) {
  try {
    return requireOptionalNativeModule(name) != null;
  } catch {
    return false;
  }
}

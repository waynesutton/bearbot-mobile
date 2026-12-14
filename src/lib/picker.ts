// The photo picker is native code that builds from before 1.4.0 don't have.
// Over the air updates reach those builds too, so the picker loads only when
// its native module is there, and the photo button hides when it isn't.
import { requireOptionalNativeModule } from 'expo';

export const photosAvailable = requireOptionalNativeModule('ExponentImagePicker') != null;

export function loadPicker() {
  return import('expo-image-picker');
}

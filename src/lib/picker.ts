// The photo picker is native code that builds from before 1.4.0 don't have.
// Over the air updates reach those builds too, so the picker loads only when
// its native module is there, and the photo button hides when it isn't.
import { TurboModuleRegistry } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export const photosAvailable = requireOptionalNativeModule('ExponentImagePicker') != null;
// Choosing a file and scanning a document each need native code that builds
// from before 1.15.0 don't have. Their rows in the attach menu stay dimmed
// there, and neither package is loaded: loading one without its native code throws.
export const filePickerAvailable = requireOptionalNativeModule('ExpoDocumentPicker') != null;
export const documentScanAvailable = TurboModuleRegistry.get('DocumentScanner') != null;
// Pasting a copied picture needs native code that builds from before 1.19.0 don't have.
export const clipboardAvailable = requireOptionalNativeModule('ExpoClipboard') != null;

export function loadFilePicker() {
  return import('expo-document-picker');
}

export function loadClipboard() {
  return import('expo-clipboard');
}

export function loadScanner() {
  return import('react-native-document-scanner-plugin');
}

export function loadPicker() {
  return import('expo-image-picker');
}

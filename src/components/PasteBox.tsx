// Goes around a message box so a picture pasted into it, from the keyboard or
// the Paste menu, lands in the photo tray. The native half is ours, in
// modules/paste-images. Builds from before 1.22.0 don't have it, so there this
// is a plain view and the box works as it did.
import type { ReactNode } from 'react';
import { View, type NativeSyntheticEvent, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { requireNativeView, requireOptionalNativeModule } from 'expo';

type NativeProps = ViewProps & { onPasteImages: (event: NativeSyntheticEvent<{ uris: string[] }>) => void };

const NativePasteBox = requireOptionalNativeModule('PasteImages') != null ? requireNativeView<NativeProps>('PasteImages') : null;

export function PasteBox({ onImages, style, children }: { onImages: (uris: string[]) => void; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  if (!NativePasteBox) return <View style={style}>{children}</View>;
  return (
    <NativePasteBox style={style} onPasteImages={(event) => onImages(event.nativeEvent.uris)}>
      {children}
    </NativePasteBox>
  );
}

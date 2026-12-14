// A screen body that lifts its bottom edge above the keyboard.
// It measures how far the keyboard actually overlaps this view, so it works
// under any header height, unlike KeyboardAvoidingView's fixed offset guess.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, LayoutAnimation, Platform, View, type HostInstance, type KeyboardEvent, type StyleProp, type ViewStyle } from 'react-native';

export function KeyboardView({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const ref = useRef<HostInstance>(null);
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const animate = (e: KeyboardEvent) => {
      // Match the keyboard's own slide so the composer moves with it.
      if (ios && e.duration) {
        LayoutAnimation.configureNext({ duration: e.duration, update: { type: LayoutAnimation.Types.keyboard } });
      }
    };
    const show = Keyboard.addListener(ios ? 'keyboardWillChangeFrame' : 'keyboardDidShow', (e) => {
      ref.current?.measureInWindow((_x, y, _w, h) => {
        // Padding doesn't change this view's frame, so its bottom edge against the
        // keyboard's top edge is the whole overlap.
        const overlap = Math.max(0, y + h - e.endCoordinates.screenY);
        animate(e);
        setInset(overlap);
      });
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => {
      animate(e);
      setInset(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <View ref={ref} style={[style, { paddingBottom: inset }]}>
      {children}
    </View>
  );
}

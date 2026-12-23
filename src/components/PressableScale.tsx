// A Pressable that dips to 97% the moment a finger lands and springs back on
// release, so a tap reads as physical. With Reduce Motion on, it dims instead.
import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { EASE_OUT, haptic, PRESS_MS } from '../lib/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// How far it dips, how fast, and on which curve.
type Dip = { scale: number; ms: number; ease: typeof EASE_OUT };
const DIP: Dip = { scale: 0.97, ms: PRESS_MS, ease: EASE_OUT };

type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; dip?: Dip };

export function PressableScale({ style, dip = DIP, onPress, onPressIn, onPressOut, pressRetentionOffset, ...rest }: Props) {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);

  return (
    <AnimatedPressable
      {...rest}
      // A finger that drifts a little still counts as the same press.
      pressRetentionOffset={pressRetentionOffset ?? 16}
      // After the button's own work, so a button with its own haptic doesn't buzz twice.
      onPress={
        onPress
          ? (e) => {
              onPress(e);
              haptic.tap();
            }
          : undefined
      }
      onPressIn={(e) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      style={[
        style,
        reduced
          ? { opacity: pressed ? 0.6 : 1, transitionProperty: 'opacity', transitionDuration: PRESS_MS, transitionTimingFunction: EASE_OUT }
          : { transform: [{ scale: pressed ? dip.scale : 1 }], transitionProperty: 'transform', transitionDuration: dip.ms, transitionTimingFunction: dip.ease },
      ]}
    />
  );
}

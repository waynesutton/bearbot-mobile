// A Pressable that dips to 97% the moment a finger lands and springs back on
// release, so a tap reads as physical. With Reduce Motion on, it dims instead.
import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { EASE_OUT, PRESS_MS } from '../lib/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

export function PressableScale({ style, onPressIn, onPressOut, pressRetentionOffset, ...rest }: Props) {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);

  return (
    <AnimatedPressable
      {...rest}
      // A finger that drifts a little still counts as the same press.
      pressRetentionOffset={pressRetentionOffset ?? 16}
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
          : { transform: [{ scale: pressed ? 0.97 : 1 }], transitionProperty: 'transform', transitionDuration: PRESS_MS, transitionTimingFunction: EASE_OUT },
      ]}
    />
  );
}

// A small dot that breathes while an agent is running. With Reduce Motion on
// it stays still.
import { type ColorValue } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { theme } from '../lib/theme';

const breathe = { from: { opacity: 1 }, to: { opacity: 0.25 } };

export function PulseDot({ size = 8, color = theme.running }: { size?: number; color?: ColorValue }) {
  const reduced = useReducedMotion();
  return (
    <Animated.View
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        reduced
          ? null
          : {
              animationName: breathe,
              animationDuration: '900ms',
              animationIterationCount: 'infinite',
              animationDirection: 'alternate',
              animationTimingFunction: 'ease-in-out',
            },
      ]}
    />
  );
}

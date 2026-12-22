// A tick that draws itself, alone or inside a ring. Built from plain views
// because the app has no SVG package, and adding one needs a cable install.
import { useEffect } from 'react';
import { StyleSheet, View, type ColorValue } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { EASE_CARD_FN } from '../lib/motion';

// The tick's corners as shares of its box: where it starts, turns and ends.
const START = [0.3, 0.52];
const TURN = [0.44, 0.66];
const END = [0.7, 0.36];
const DOWN = Math.hypot(TURN[0] - START[0], TURN[1] - START[1]);
const UP = Math.hypot(END[0] - TURN[0], END[1] - TURN[1]);
// How far through the tick the pen turns the corner.
const CORNER = DOWN / (DOWN + UP);

// `progress` runs from 0 (nothing) to 1 (the whole tick).
export function Tick({ size, stroke, color, progress }: { size: number; stroke: number; color: ColorValue; progress: SharedValue<number> }) {
  const down = useAnimatedStyle(() => ({
    opacity: progress.get() > 0 ? 1 : 0,
    transform: [{ rotate: `${angle(START, TURN)}rad` }, { scaleX: Math.min(progress.get() / CORNER, 1) }],
  }));
  const up = useAnimatedStyle(() => ({
    opacity: progress.get() > CORNER ? 1 : 0,
    transform: [{ rotate: `${angle(TURN, END)}rad` }, { scaleX: Math.max((progress.get() - CORNER) / (1 - CORNER), 0) }],
  }));
  const line = (from: number[], length: number) => ({
    left: from[0] * size - stroke / 2,
    top: from[1] * size - stroke / 2,
    width: length * size + stroke,
    height: stroke,
    borderRadius: stroke / 2,
    backgroundColor: color,
    transformOrigin: [stroke / 2, stroke / 2, 0],
  });
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.line, line(START, DOWN), down]} />
      <Animated.View style={[styles.line, line(TURN, UP), up]} />
    </View>
  );
}

function angle(from: number[], to: number[]): number {
  'worklet';
  return Math.atan2(to[1] - from[1], to[0] - from[0]);
}

// The check-in-circle: the ring draws clockwise from the top, then the tick. Once, when it appears.
export function DrawnCheck({ size, color }: { size: number; color: ColorValue }) {
  const reduced = useReducedMotion();
  const ring = useSharedValue(reduced ? 1 : 0);
  const tick = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    ring.set(withDelay(100, withTiming(1, { duration: 500, easing: EASE_CARD_FN })));
    tick.set(withDelay(380, withTiming(1, { duration: 250, easing: EASE_CARD_FN })));
  }, [ring, tick]);

  return (
    <View style={{ width: size, height: size }} accessible={false}>
      <HalfRing side="right" size={size} color={color} progress={ring} />
      <HalfRing side="left" size={size} color={color} progress={ring} />
      <Tick size={size} stroke={1.5} color={color} progress={tick} />
    </View>
  );
}

// Half a ring that turns into view from behind the clipped other half.
function HalfRing({ side, size, color, progress }: { side: 'left' | 'right'; size: number; color: ColorValue; progress: SharedValue<number> }) {
  const right = side === 'right';
  const half = size / 2;
  const turn = useAnimatedStyle(() => {
    const share = right ? Math.min(progress.get() * 2, 1) : Math.max(progress.get() * 2 - 1, 0);
    return { transform: [{ rotate: `${share * 180 - 180}deg` }] };
  });
  return (
    <View style={[styles.clip, { left: right ? half : 0, width: half, height: size }]}>
      <Animated.View style={[styles.line, { left: right ? -half : 0, width: size, height: size }, turn]}>
        <View style={[styles.clip, { left: right ? half : 0, width: half, height: size }]}>
          <View style={[styles.line, { left: right ? -half : 0, width: size, height: size, borderRadius: half, borderWidth: 1.5, borderColor: color }]} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { position: 'absolute' },
  clip: { position: 'absolute', top: 0, overflow: 'hidden' },
});

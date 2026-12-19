// A capsule above the message box that says what the agent is doing right now.
// The line rolls over as the step changes, and the capsule shows Done for a
// moment when the agent finishes.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { EASE_IN_OUT_FN, EASE_OUT_FN } from '../lib/motion';
import { theme, radius, space } from '../lib/theme';
import { Icon } from './Icon';
import { PulseDot } from './PulseDot';

const DONE_MS = 2000;

const pillIn = FadeIn.duration(180).easing(EASE_OUT_FN);
const pillOut = FadeOut.duration(150).easing(EASE_OUT_FN);
const lineIn = FadeIn.duration(160).easing(EASE_OUT_FN);
// The capsule changes width with its line instead of snapping.
const resize = LinearTransition.duration(200).easing(EASE_IN_OUT_FN);

export function WorkingPill({ running, working }: { running: boolean; working?: string }) {
  // Done only shows for a run that ended while this screen was open.
  const [wasRunning, setWasRunning] = useState(running);
  const [done, setDone] = useState(false);
  if (running !== wasRunning) {
    setWasRunning(running);
    setDone(!running);
  }

  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => setDone(false), DONE_MS);
    return () => clearTimeout(id);
  }, [done]);

  if (!running && !done) return null;
  const label = running ? working?.trim() || 'Working' : 'Done';

  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <Animated.View entering={pillIn} exiting={pillOut} layout={resize} style={styles.pill}>
        {running ? <PulseDot /> : <Icon name="checkmark" size={12} color={theme.ink} fallback={<Text style={styles.check}>✓</Text>} />}
        <Animated.Text key={label} entering={lineIn} style={styles.label} numberOfLines={1}>
          {label}
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: space.md, paddingBottom: space.xs },
  pill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    backgroundColor: theme.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm + 2,
    paddingVertical: 7,
  },
  label: { flexShrink: 1, fontSize: 13, fontWeight: '500', color: theme.ink },
  check: { fontSize: 12, fontWeight: '700', color: theme.ink },
});

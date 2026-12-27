// The line above a reply that says how long the agent worked. Closed until
// it's tapped, then it shows each step and what the agent said on the way.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import type { Step, ThreadMessage } from '../lib/api';
import { EASE_OUT, haptic } from '../lib/motion';
import { theme, radius, space } from '../lib/theme';
import { foldTitle, stepIcon, workLines, type Fold } from '../lib/turns';
import { useSteps } from '../lib/use-steps';
import { Icon } from './Icon';

const TURN_MS = 180;

type Props = {
  fold: Fold;
  open: boolean;
  onToggle: () => void;
  // The list is upside down, so what's added pushes everything above it up. This scrolls it back.
  // `always` is for what a tap opened; the rest follows the newest step when you're at the bottom.
  onGrew: (by: number, always: boolean) => void;
  // Where the messages start, under the bar that floats over them.
  top: number;
  // A message in here that Find is on.
  find?: number;
  token: string;
  threadId: string;
  renderSaid: (m: ThreadMessage) => ReactNode;
};

export function WorkFold({ fold, open, onToggle, onGrew, top, find, token, threadId, renderSaid }: Props) {
  const reduced = useReducedMotion();
  const box = useRef<HostInstance>(null);
  const height = useRef(0);
  // Set by a tap, until what it opened or closed has been drawn.
  const holding = useRef(false);

  // Measured before the screen paints, so the line never jumps.
  // `below` is for steps added at the end, not above what was there.
  function drawn(done: boolean, below: boolean) {
    box.current?.measure((_x, _y, _w, h, _px, y) => {
      const grew = h - height.current;
      const first = !height.current;
      height.current = h;
      // Steps added above the screen don't move what's on it.
      if (grew && !first && (holding.current || (below && y + h > top))) onGrew(grew, holding.current);
      if (done) holding.current = false;
    });
  }
  useLayoutEffect(() => {
    if (!open) drawn(true, false);
  });

  return (
    <View ref={box} collapsable={false} style={styles.box}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={foldTitle(fold.live, fold.ms)}
        accessibilityHint={open ? 'Hides what the agent did' : 'Shows what the agent did'}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.line, pressed && styles.pressed]}
        onPress={() => {
          holding.current = true;
          haptic.tap();
          onToggle();
        }}
      >
        {fold.live && fold.startedAt ? <Ticking since={fold.startedAt} /> : <Text style={styles.title}>{foldTitle(fold.live, fold.ms)}</Text>}
        <Animated.View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }], transitionProperty: 'transform', transitionDuration: reduced ? 0 : TURN_MS, transitionTimingFunction: EASE_OUT }}>
          <Icon name="chevron.right" size={11} color={theme.muted} fallback={<Text style={styles.title}>›</Text>} />
        </Animated.View>
      </Pressable>
      {open ? <Work fold={fold} find={find} token={token} threadId={threadId} renderSaid={renderSaid} onDrawn={drawn} /> : null}
    </View>
  );
}

// "Working for 2m 13s", counting up. On its own, so only these words redraw each second.
function Ticking({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <Text style={styles.title}>{foldTitle(true, now - Date.parse(since) || 0)}</Text>;
}

function Work({ fold, find, token, threadId, renderSaid, onDrawn }: Pick<Props, 'fold' | 'find' | 'token' | 'threadId' | 'renderSaid'> & { onDrawn: (done: boolean, below: boolean) => void }) {
  const { held, failed, older, more } = useSteps({ token, threadId, before: fold.before, backTo: find });
  const ready = Boolean(held) || failed;
  // With no steps to show, the words are still here from the thread itself.
  const work = ready ? workLines(fold, held, failed ? fold.after : older === 'failed' ? find : undefined) : { lines: [], more: false };
  const first = held?.rows[0]?.seq;
  const lastFirst = useRef(first);
  useLayoutEffect(() => {
    onDrawn(ready, first === lastFirst.current);
    lastFirst.current = first;
  });

  return (
    <View style={styles.work}>
      {failed ? <Tap label="Couldn’t load the steps. Tap to try again." onPress={more} /> : null}
      {work.more ? <Tap label={older === 'loading' ? 'Loading earlier steps' : older === 'failed' ? 'Couldn’t load earlier steps. Tap to try again.' : 'Show earlier steps'} onPress={more} /> : null}
      {work.lines.map((line) => (line.kind === 'said' ? <View key={line.m.seq}>{renderSaid(line.m)}</View> : <Steps key={line.key} steps={line.steps} />))}
      {!ready ? <Text style={styles.note}>Loading steps</Text> : !failed && !work.lines.length ? <Text style={styles.note}>{fold.live ? 'No steps yet.' : 'No steps in this one.'}</Text> : null}
    </View>
  );
}

function Tap({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.tap, pressed && styles.pressed]}>
      <Text style={styles.tapLabel}>{label}</Text>
    </Pressable>
  );
}

function Steps({ steps }: { steps: Step[] }) {
  return (
    <View style={styles.steps}>
      {steps.map((s) => (
        <View key={s.seq} style={styles.step}>
          <View style={styles.icon}>
            <Icon name={stepIcon(s.toolKind)} size={14} color={theme.muted} fallback={<View style={styles.dot} />} />
          </View>
          {/* The middle goes when it's long: a path says most at its end. */}
          <Text style={styles.stepText} numberOfLines={1} ellipsizeMode="middle">{s.text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch' },
  line: { minHeight: 40, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.xs, paddingHorizontal: space.xs, paddingRight: space.md },
  pressed: { opacity: 0.6 },
  title: { fontSize: 14, color: theme.muted, fontVariant: ['tabular-nums'] },
  work: { gap: space.sm + 2, paddingHorizontal: space.xs, paddingBottom: space.sm },
  note: { fontSize: 14, color: theme.muted },
  steps: { gap: space.xs },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 22 },
  icon: { width: 20, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: radius.pill, backgroundColor: theme.muted },
  stepText: { flex: 1, fontSize: 14, color: theme.muted },
  tap: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' },
  tapLabel: { fontSize: 14, fontWeight: '600', color: theme.ink },
});

// The card under a finished turn that needs nothing: what's still open, the
// agent's follow-ups to tick and send, and pills to archive or hibernate.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { router } from 'expo-router';
import type { ThreadRow } from '../lib/api';
import { cardHibernateChoices, endText, followUpMessage, linkWords, orderedEnds, toggleFollowUp } from '../lib/done-card';
import { EASE_CARD, EASE_CARD_FN, haptic } from '../lib/motion';
import { theme, radius, space } from '../lib/theme';
import { DrawnCheck, Tick } from './DrawnCheck';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

// The quick fades: the card leaving, and the pills changing over.
const QUICK_MS = 150;
const SEND_HEIGHT = 44;
const appear = { from: { opacity: 0, transform: [{ translateY: 10 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } };

// The app is light only for now (app.json), so dark waits here until it isn't.
const palettes = {
  light: { bg: theme.bg, line: theme.line, ink: theme.ink, muted: theme.muted, fill: '#E3E3E8', accent: theme.inverse, onAccent: theme.inverseInk },
  dark: { bg: '#1C1C1E', line: '#38383A', ink: '#FFFFFF', muted: '#98989F', fill: '#2C2C2E', accent: '#FFFFFF', onAccent: '#0A0A0A' },
};
type Colors = (typeof palettes)['dark'];

export function DoneCard({
  thread,
  sending,
  onSend,
  onSent,
  onArchive,
  onUnarchive,
  onHibernate,
  onLeft,
}: {
  thread: ThreadRow;
  sending: boolean;
  // Resolves to false when it couldn't be sent, and the card comes back.
  onSend: (text: string) => Promise<boolean>;
  // The ticked follow-ups are sent and the card has faded.
  onSent: () => void;
  onArchive: () => void;
  onUnarchive: () => void;
  onHibernate: (until: string) => void;
  // The card has faded after Archive or a hibernate choice.
  onLeft: () => void;
}) {
  const c: Colors = palettes[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState<number[]>([]);
  const [leaving, setLeaving] = useState(false);
  const left = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(left.current), []);

  const next = thread.next ?? [];
  const pickOne = thread.nextPick === 'one' && next.length > 1;
  const ends = orderedEnds(thread.looseEnds);
  const busy = sending || leaving;
  const quick = reduced ? 0 : QUICK_MS;

  async function send() {
    if (busy || !picked.length) return;
    setLeaving(true);
    const faded = new Promise((done) => setTimeout(done, quick));
    const [sent] = await Promise.all([onSend(followUpMessage(next, picked)), faded]);
    if (sent) onSent();
    else setLeaving(false);
  }

  // The change goes to the Mac on the tap. Only leaving the screen waits for the fade.
  function leave(change: () => void) {
    if (busy) return;
    haptic.select();
    setLeaving(true);
    change();
    left.current = setTimeout(onLeft, quick);
  }

  return (
    <Animated.View
      pointerEvents={leaving ? 'none' : 'auto'}
      style={{
        opacity: leaving ? 0 : 1,
        transform: [{ scale: leaving && !reduced ? 0.97 : 1 }],
        transitionProperty: ['opacity', 'transform'],
        transitionDuration: quick,
        transitionTimingFunction: EASE_CARD,
      }}
    >
      <Animated.View
        style={[
          styles.card,
          { backgroundColor: c.bg, borderColor: c.line },
          reduced ? null : { animationName: appear, animationDuration: 500, animationTimingFunction: EASE_CARD, animationFillMode: 'both' },
        ]}
      >
        <View style={styles.header} accessible accessibilityRole="header" accessibilityLabel="Done">
          <DrawnCheck size={18} color={c.muted} />
          <Text style={[styles.title, { color: c.muted }]}>Done</Text>
        </View>

        {ends.length ? (
          <View style={styles.group}>
            <Text style={[styles.label, { color: c.muted }]}>{ends.some((e) => e.kind !== 'scheduled') ? 'Still open' : 'Coming back'}</Text>
            {ends.map((end, i) => {
              const booked = end.kind === 'scheduled';
              const id = end.threadId;
              return (
                <View key={i} style={styles.row}>
                  <View style={styles.mark}>
                    <Icon
                      name={booked ? 'clock' : 'exclamationmark.circle'}
                      size={17}
                      color={c.muted}
                      fallback={<View style={[styles.dot, { backgroundColor: c.muted }]} />}
                    />
                  </View>
                  <Text
                    style={[styles.text, { color: c.ink }, id ? styles.link : null]}
                    accessibilityRole={id ? 'link' : undefined}
                    onPress={id ? () => router.push({ pathname: '/thread/[id]', params: { id } }) : undefined}
                  >
                    {endText(end)}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}

        {next.length ? (
          <View>
            <Text style={[styles.label, { color: c.muted }]}>{pickOne ? 'Or pick one' : 'Or carry on'}</Text>
            {next.map((step, i) => {
              const on = picked.includes(i);
              return (
                <PressableScale
                  key={i}
                  accessibilityRole={pickOne ? 'radio' : 'checkbox'}
                  accessibilityState={{ checked: on }}
                  disabled={busy}
                  style={[styles.row, styles.followUp]}
                  onPress={() => {
                    haptic.select();
                    setPicked((p) => toggleFollowUp(p, i, pickOne));
                  }}
                >
                  <FollowUpMark on={on} colors={c} />
                  <View style={styles.words}>
                    <Text style={[styles.text, { color: c.ink }]}>{linkWords(step)}</Text>
                    {pickOne && thread.nextSuggested === i ? <Text style={[styles.recommended, { color: c.muted }]}>★ Recommended</Text> : null}
                  </View>
                </PressableScale>
              );
            })}
            <Animated.View
              pointerEvents={picked.length ? 'auto' : 'none'}
              accessibilityElementsHidden={!picked.length}
              style={[
                styles.sendWrap,
                {
                  height: picked.length ? SEND_HEIGHT + space.xs : 0,
                  opacity: picked.length ? 1 : 0,
                  transitionProperty: ['height', 'opacity'],
                  transitionDuration: reduced ? 0 : 300,
                  transitionTimingFunction: EASE_CARD,
                },
              ]}
            >
              <PressableScale accessibilityRole="button" dip={SEND_DIP} disabled={busy || !picked.length} style={[styles.send, { backgroundColor: c.accent }]} onPress={send}>
                <Text style={[styles.pillText, { color: c.onAccent }]} maxFontSizeMultiplier={1.5}>Send</Text>
              </PressableScale>
            </Animated.View>
          </View>
        ) : null}

        <Pills
          colors={c}
          archived={Boolean(thread.archivedAt)}
          canHibernate={ends.length > 0 || next.length > 0}
          disabled={busy}
          onArchive={() => leave(onArchive)}
          onUnarchive={() => {
            haptic.select();
            onUnarchive();
          }}
          onHibernate={(until) => leave(() => onHibernate(until))}
        />
      </Animated.View>
    </Animated.View>
  );
}

// The empty circle beside a follow-up. Ticked, it fills and the tick draws.
function FollowUpMark({ on, colors }: { on: boolean; colors: Colors }) {
  const fill = useSharedValue(on ? 1 : 0);
  const tick = useSharedValue(on ? 1 : 0);

  useEffect(() => {
    const timing = { duration: 250, easing: EASE_CARD_FN };
    fill.set(withTiming(on ? 1 : 0, timing));
    tick.set(on ? withDelay(80, withTiming(1, timing)) : withTiming(0, { duration: QUICK_MS, easing: EASE_CARD_FN }));
  }, [on, fill, tick]);

  const filled = useAnimatedStyle(() => ({ transform: [{ scale: fill.get() }] }));
  return (
    <View style={[styles.mark, styles.circle, { borderColor: colors.muted }]}>
      <Animated.View style={[styles.circleFill, { backgroundColor: colors.accent }, filled]}>
        <Tick size={MARK} stroke={2} color={colors.onAccent} progress={tick} />
      </Animated.View>
    </View>
  );
}

// Archive and Hibernate, which swap in place for when to wake the thread.
function Pills({
  colors,
  archived,
  canHibernate,
  disabled,
  onArchive,
  onUnarchive,
  onHibernate,
}: {
  colors: Colors;
  archived: boolean;
  canHibernate: boolean;
  disabled: boolean;
  onArchive: () => void;
  onUnarchive: () => void;
  onHibernate: (until: string) => void;
}) {
  const reduced = useReducedMotion();
  const [choosing, setChoosing] = useState(false);
  const [hidden, setHidden] = useState(false);
  // The wake times can wrap to a second line on a narrow phone, so the card grows to fit instead of snapping.
  const [height, setHeight] = useState<number>();
  const swapping = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(swapping.current), []);

  function swap(to: boolean) {
    haptic.select();
    if (reduced) {
      setChoosing(to);
      return;
    }
    setHidden(true);
    swapping.current = setTimeout(() => {
      setChoosing(to);
      setHidden(false);
    }, QUICK_MS);
  }

  const off = disabled || hidden;
  return (
    <Animated.View
      style={{ height, transitionProperty: 'height', transitionDuration: reduced ? 0 : QUICK_MS, transitionTimingFunction: EASE_CARD }}
    >
      <Animated.View
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        style={[
          styles.pills,
          {
            opacity: hidden ? 0 : 1,
            transform: [{ translateY: hidden ? 4 : 0 }],
            transitionProperty: ['opacity', 'transform'],
            transitionDuration: reduced ? 0 : QUICK_MS,
            transitionTimingFunction: EASE_CARD,
          },
        ]}
      >
        {choosing ? (
          <>
            {cardHibernateChoices(new Date()).map((choice, i) => (
              // Worked out again on the tap, so a card left open still sleeps for the full time.
              <Pill key={choice.label} label={choice.label} colors={colors} disabled={off} onPress={() => onHibernate(cardHibernateChoices(new Date())[i].until)} />
            ))}
            <Pill label="Back" colors={colors} disabled={off} quiet onPress={() => swap(false)} />
          </>
        ) : archived ? (
          <Pill label="Back to inbox" colors={colors} disabled={off} onPress={onUnarchive} />
        ) : (
          <>
            <Pill label="Archive" colors={colors} disabled={off} onPress={onArchive} />
            {canHibernate ? <Pill label="Hibernate" colors={colors} disabled={off} onPress={() => swap(true)} /> : null}
          </>
        )}
      </Animated.View>
    </Animated.View>
  );
}

// Words in a capsule. A quiet one is the words alone.
function Pill({ label, colors, disabled, quiet, onPress }: { label: string; colors: Colors; disabled: boolean; quiet?: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="button"
      dip={PILL_DIP}
      hitSlop={{ top: 4, bottom: 4 }}
      disabled={disabled}
      style={[styles.pill, quiet ? styles.quiet : { backgroundColor: colors.fill }]}
      onPress={onPress}
    >
      <Text style={[styles.pillText, { color: quiet ? colors.muted : colors.ink }]} maxFontSizeMultiplier={1.5}>{label}</Text>
    </PressableScale>
  );
}

const MARK = 20;
const PILL_DIP = { scale: 0.95, ms: 150, ease: EASE_CARD };
const SEND_DIP = { scale: 0.97, ms: 150, ease: EASE_CARD };

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.md, marginTop: space.xs },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  title: { fontSize: 15, fontWeight: '500' },
  group: { gap: space.xs + 2 },
  label: { fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  followUp: { paddingVertical: space.sm },
  words: { flex: 1, gap: 2 },
  text: { flexShrink: 1, fontSize: 15, lineHeight: 20 },
  link: { textDecorationLine: 'underline' },
  recommended: { fontSize: 12, lineHeight: 16 },
  mark: { width: MARK, height: MARK, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  circle: { borderRadius: MARK / 2, borderWidth: 1.5 },
  // Over the circle's own edge, so a ticked one has no grey rim.
  circleFill: { position: 'absolute', top: -1.5, left: -1.5, width: MARK, height: MARK, borderRadius: MARK / 2 },
  sendWrap: { overflow: 'hidden', justifyContent: 'flex-end' },
  send: { height: SEND_HEIGHT, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { height: 34, borderRadius: radius.pill, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  quiet: { paddingHorizontal: 8 },
  pillText: { fontSize: 15, fontWeight: '500' },
});

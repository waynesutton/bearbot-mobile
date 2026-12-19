// The picker behind the pill: which pool or login the thread uses, its model,
// and its effort. Each tap is sent to the thread's Mac straight away.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ThreadChange } from '../lib/api';
import { choiceTitle, effortTitle, loginName, type ThreadSetup } from '../lib/models';
import { EASE_OUT, haptic } from '../lib/motion';
import { theme, radius, space } from '../lib/theme';

const IN_MS = 220;
const OUT_MS = 160;

export type Picked = { accountId?: string; poolId?: string | null; model?: string | null; effort?: string | null };

export function ModelSheet({
  open,
  onClose,
  setup,
  accountId,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  setup: ThreadSetup;
  // The login the thread is on now.
  accountId?: string;
  onPick: (picked: Picked, change: ThreadChange) => void;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  // In the tree while open and while it closes, like the thread menu.
  const [mounted, setMounted] = useState(false);
  const [painted, setPainted] = useState(false);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => setPainted(true));
      return () => cancelAnimationFrame(frame);
    }
    const gone = setTimeout(() => {
      setMounted(false);
      setPainted(false);
    }, OUT_MS + 30);
    return () => clearTimeout(gone);
  }, [open]);

  if (!mounted) return null;
  const visible = open && painted;
  const { pools, logins, pool, choices, model, effort, efforts, provider, locked } = setup;
  const showLogins = pools.length + logins.length > 1;

  function pick(picked: Picked, change: ThreadChange) {
    haptic.select();
    onPick(picked, change);
  }

  return (
    <View style={styles.layer} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View
        style={[styles.dim, { opacity: visible ? 1 : 0, transitionProperty: 'opacity', transitionDuration: visible ? IN_MS : OUT_MS, transitionTimingFunction: EASE_OUT }]}
      >
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={onClose} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          { paddingBottom: insets.bottom + space.sm },
          {
            opacity: visible || !reduced ? 1 : 0,
            // It rises from the bottom edge, where the pill is.
            transform: [{ translateY: visible || reduced ? 0 : 480 }],
            transitionProperty: ['opacity', 'transform'],
            transitionDuration: visible ? IN_MS : OUT_MS,
            transitionTimingFunction: EASE_OUT,
          },
        ]}
      >
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            Model and login
          </Text>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={onClose}>
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {showLogins ? (
            <>
              <Text style={styles.section}>Login</Text>
              <View style={styles.chips}>
                {pools.map((p) => (
                  <Chip key={`pool:${p.id}`} label={p.title} note="Pool" on={pool?.id === p.id} onPress={() => pick({ poolId: p.id }, { poolId: p.id, provider })} />
                ))}
                {logins.map((a) => (
                  <Chip
                    key={a.id}
                    label={loginName(a, a.id)}
                    note={a.planEnded ? 'Plan ended' : a.signedOut ? 'Signed out' : undefined}
                    on={!pool && accountId === a.id}
                    onPress={() => pick({ accountId: a.id, poolId: null }, { accountId: a.id, poolId: null })}
                  />
                ))}
              </View>
              {pools.length ? <Text style={styles.help}>A pool picks the login, and moves on when one runs out.</Text> : null}
            </>
          ) : null}

          <Text style={styles.section}>Model</Text>
          {locked ? <Text style={styles.help}>This pool sets the model for its threads.</Text> : null}
          <View style={[styles.card, locked && styles.off]}>
            {choices.length ? (
              choices.map((c, i) => {
                const on = model === c.id || model === c.model;
                return (
                  <Pressable
                    key={c.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on, disabled: locked }}
                    disabled={locked}
                    style={({ pressed }) => [styles.row, i > 0 && styles.rowRule, pressed && styles.rowPressed]}
                    onPress={() => pick({ model: c.id }, { model: c.id })}
                  >
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{c.title}</Text>
                      {c.description ? (
                        <Text style={styles.rowNote} numberOfLines={2}>
                          {c.description}
                        </Text>
                      ) : null}
                    </View>
                    {on ? <Text style={styles.tick}>✓</Text> : null}
                  </Pressable>
                );
              })
            ) : (
              <Text style={styles.empty}>{model ? `${choiceTitle(model, choices)}. This login lists no other models.` : 'This login lists no models.'}</Text>
            )}
          </View>

          {efforts.length ? (
            <>
              <Text style={styles.section}>Effort</Text>
              <View style={styles.chips}>
                {efforts.map((level) => (
                  <Chip key={level} label={effortTitle(level)} on={effort === level} onPress={() => pick({ effort: level }, { effort: level })} />
                ))}
              </View>
            </>
          ) : null}
          <Text style={styles.help}>Changes take effect on the thread&apos;s next turn.</Text>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

function Chip({ label, note, on, onPress }: { label: string; note?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]} onPress={onPress}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
      {note ? <Text style={[styles.chipNote, on && styles.chipTextOn]}>{note}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 30, justifyContent: 'flex-end' },
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.28)' },
  sheet: { maxHeight: '78%', backgroundColor: theme.bg, borderTopLeftRadius: radius.lg + 4, borderTopRightRadius: radius.lg + 4 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.xs },
  title: { fontSize: 17, fontWeight: '600', color: theme.ink },
  done: { fontSize: 16, fontWeight: '600', color: theme.ink },
  body: { paddingHorizontal: space.md, paddingBottom: space.md },
  section: { fontSize: 13, fontWeight: '600', color: theme.muted, marginTop: space.md, marginBottom: space.xs },
  help: { fontSize: 13, lineHeight: 18, color: theme.muted, marginTop: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.xs, borderRadius: radius.pill, paddingHorizontal: space.sm + 4, paddingVertical: 9, backgroundColor: theme.surface },
  chipOn: { backgroundColor: theme.inverse },
  chipText: { fontSize: 15, fontWeight: '500', color: theme.ink },
  chipNote: { fontSize: 12, color: theme.muted },
  chipTextOn: { color: theme.inverseInk },
  card: { borderRadius: radius.md, backgroundColor: theme.surface, overflow: 'hidden' },
  off: { opacity: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: 12 },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.line },
  rowPressed: { backgroundColor: theme.line },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 16, color: theme.ink },
  rowNote: { fontSize: 13, lineHeight: 18, color: theme.muted, marginTop: 2 },
  tick: { fontSize: 16, fontWeight: '700', color: theme.ink },
  empty: { fontSize: 14, lineHeight: 20, color: theme.muted, padding: space.md },
});

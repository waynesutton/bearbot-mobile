// Find: the bar you type in, and the marks on found words. The bar takes the
// message box's place, right above the keyboard.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View, type HostInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cutMarks, findRanges } from '../lib/find';
import { edge, theme, radius, space } from '../lib/theme';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

// What to mark in one message. `block` is the passage you're on, when it's in this message.
export type Finding = { terms: string[]; block?: number; reveal: (passage: HostInstance) => void };
export const FindScope = createContext<Finding | null>(null);
const OnThisBlock = createContext(false);

// Around each passage of a message, so the thread can scroll to the exact one.
export function FindBlock({ block, children }: { block: number; children: ReactNode }) {
  const find = useContext(FindScope);
  const ref = useRef<HostInstance>(null);
  const current = find?.block === block;
  const reveal = find?.reveal;
  useEffect(() => {
    if (current && ref.current) reveal?.(ref.current);
  }, [current, reveal]);
  return (
    <OnThisBlock.Provider value={current}>
      <View ref={ref} collapsable={false}>{children}</View>
    </OnThisBlock.Provider>
  );
}

// Returns a function that draws one piece of `whole`, starting at `from`, with its found words marked.
export function useMarks(whole: string): (piece: string, from: number) => ReactNode {
  const terms = useContext(FindScope)?.terms;
  const current = useContext(OnThisBlock);
  const ranges = useMemo(() => findRanges(whole, terms ?? []), [whole, terms]);
  return (piece, from) => {
    if (!ranges.length) return piece;
    return cutMarks(piece, from, ranges).map((p, i) => (p.hit ? <Text key={i} style={current ? styles.now : styles.hit}>{p.text}</Text> : p.text));
  };
}

export function FindBar({
  value,
  onChange,
  onClose,
  placeholder,
  autoFocus,
  count,
  note,
  onOlder,
  onNewer,
}: {
  value: string;
  onChange: (text: string) => void;
  onClose: () => void;
  placeholder: string;
  autoFocus: boolean;
  // "2 of 14", or why there's no number.
  count?: string;
  // A line above the bar.
  note?: string;
  // The arrows. Left out when there is nothing to step through.
  onOlder?: () => void;
  onNewer?: () => void;
}) {
  const steps = onOlder && onNewer;
  // With the keyboard down, the bar clears the iPhone's home line.
  const insets = useSafeAreaInsets();
  const [typing, setTyping] = useState(() => autoFocus || Keyboard.isVisible());
  useEffect(() => {
    const up = Keyboard.addListener('keyboardWillShow', () => setTyping(true));
    const down = Keyboard.addListener('keyboardWillHide', () => setTyping(false));
    return () => {
      up.remove();
      down.remove();
    };
  }, []);
  return (
    <View style={{ paddingTop: space.sm, paddingBottom: typing ? 0 : Math.max(0, insets.bottom - space.sm) }}>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <View style={styles.row}>
        <View style={styles.field}>
          <Icon name="magnifyingglass" size={17} color={theme.muted} fallback={null} />
          <TextInput
            style={styles.input}
            // It keeps its own text, so a slow redraw of a long thread can't drop a letter.
            defaultValue={value}
            onChangeText={onChange}
            placeholder={placeholder}
            placeholderTextColor={theme.muted}
            accessibilityLabel={placeholder}
            autoFocus={autoFocus}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            submitBehavior={steps ? 'submit' : 'blurAndSubmit'}
            onSubmitEditing={onOlder}
          />
          {count ? <Text style={styles.count} accessibilityLiveRegion="polite">{count}</Text> : null}
        </View>
        {steps ? (
          <View style={styles.steps}>
            <PressableScale accessibilityRole="button" accessibilityLabel="Older match" hitSlop={4} style={styles.step} onPress={onOlder}>
              <Icon name="chevron.up" size={16} color={theme.ink} fallback={<Text style={styles.glyph}>↑</Text>} />
            </PressableScale>
            <PressableScale accessibilityRole="button" accessibilityLabel="Newer match" hitSlop={4} style={styles.step} onPress={onNewer}>
              <Icon name="chevron.down" size={16} color={theme.ink} fallback={<Text style={styles.glyph}>↓</Text>} />
            </PressableScale>
          </View>
        ) : null}
        <PressableScale accessibilityRole="button" accessibilityLabel="Close find" hitSlop={6} style={styles.close} onPress={onClose}>
          <Icon name="xmark" size={16} color={theme.ink} fallback={<Text style={styles.glyph}>✕</Text>} />
        </PressableScale>
      </View>
    </View>
  );
}

const BAR = 48;

const styles = StyleSheet.create({
  hit: { backgroundColor: theme.hit, color: theme.hitInk },
  now: { backgroundColor: theme.hitNow, color: theme.hitInk },
  note: { paddingHorizontal: space.md, paddingBottom: space.xs, fontSize: 13, lineHeight: 18, color: theme.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, paddingHorizontal: space.sm, paddingBottom: space.sm },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, height: BAR, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: theme.surface },
  input: { flex: 1, height: BAR, fontSize: 16, color: theme.ink },
  count: { fontSize: 13, color: theme.muted, fontVariant: ['tabular-nums'] },
  steps: { flexDirection: 'row', height: BAR, borderRadius: radius.pill, backgroundColor: theme.surface },
  step: { width: 42, height: BAR, alignItems: 'center', justifyContent: 'center' },
  close: { width: BAR, height: BAR, borderRadius: BAR / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: edge.line },
  glyph: { fontSize: 16, color: theme.ink },
});

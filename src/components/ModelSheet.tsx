// The model picker, laid out like the one in Threadbear's own iPhone app: pools
// along the top, then Starred and the providers, search, the models, the effort,
// and the login at the bottom. A new thread and an open one both use it.
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery } from 'convex/react';
import { phoneSetStarredModels, phoneStarredModels } from '../lib/api';
import {
  activeColumn,
  activeProvider,
  effortOf,
  effortsOf,
  isLocked,
  loginLine,
  loginRows,
  modelSections,
  pickLoginChange,
  pickModel,
  poolTabs,
  providerTitle,
  providersIn,
  starKey,
  starredRows,
  STARRED,
  toggleStar,
  UNPOOLED,
  type Badge,
  type LoginRow,
  type ModelRow,
  type PickerChange,
  type PickerContext,
} from '../lib/model-picker';
import { effortTitle } from '../lib/models';
import { EASE_OUT, haptic } from '../lib/motion';
import { theme, radius, space } from '../lib/theme';
import { Icon } from './Icon';
import { ProviderMark } from './ProviderMark';

const IN_MS = 240;
const OUT_MS = 170;
// Dragged down this far, or flicked, the sheet closes.
const CLOSE_AT = 90;

type Props = {
  open: boolean;
  onClose: () => void;
  context: PickerContext;
  token: string;
  now: number;
  onPick: (change: PickerChange) => void;
};

export function ModelSheet(props: Props) {
  const { open } = props;
  // In the tree while open and while it closes, like the thread menu. Each
  // opening starts fresh, on the tab of the model in force.
  const [mounted, setMounted] = useState(false);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) return;
    const gone = setTimeout(() => setMounted(false), OUT_MS + 30);
    return () => clearTimeout(gone);
  }, [open]);

  return mounted ? <Sheet {...props} /> : null;
}

function Sheet({ open, onClose, context, token, now, onPick }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [painted, setPainted] = useState(false);
  const [drag, setDrag] = useState(0);
  const grab = useRef({ y: 0, at: 0 });

  const saved = useQuery(phoneStarredModels, { token });
  const starred = saved?.models ?? [];
  const saveStars = useMutation(phoneSetStarredModels).withOptimisticUpdate((store, args) => {
    const rev = store.getQuery(phoneStarredModels, { token: args.token })?.rev ?? 0;
    store.setQuery(phoneStarredModels, { token: args.token }, { models: args.models, rev });
  });

  const [pickedColumn, setPickedColumn] = useState<string | null>(null);
  const [pickedProvider, setPickedProvider] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [loginsOpen, setLoginsOpen] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setPainted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const searching = Boolean(query.trim());
  const tabs = poolTabs(context);
  const column = activeColumn(context, pickedColumn);
  const provider = activeProvider(context, column, pickedProvider, starred);
  const onStarred = !searching && provider === STARRED;
  const stars = starredRows(context, column, starred);
  const sections = modelSections(context, column, provider, query);
  const efforts = effortsOf(context);
  const effort = effortOf(context);
  const line = loginLine(context);
  const logins = loginRows(context, column, provider, now);
  const locked = isLocked(context, column);

  const visible = open && painted;
  const sheetHeight = Math.round(height * 0.84);

  function openColumn(id: string) {
    haptic.select();
    // Keep the tab that's open when the next pool has it too.
    setPickedProvider(provider && (provider === STARRED || providersIn(context, id).includes(provider)) ? provider : null);
    setPickedColumn(id);
  }

  function openProvider(id: string) {
    haptic.select();
    setPickedProvider(id);
    setQuery('');
  }

  function onModel(of: string, row: ModelRow) {
    const change = pickModel(context, column, of, row.id);
    if (!change) return;
    haptic.select();
    onPick(change);
    onClose();
  }

  function onStar(of: string, row: ModelRow) {
    // Nothing to add to until the saved stars are in: saving now would drop them.
    if (saved === undefined) return;
    haptic.select();
    // Stay on this tab: starring the model in force would jump to Starred.
    if (!pickedProvider) setPickedProvider(provider ?? null);
    saveStars({ token, models: toggleStar(starred, of, row.id) }).catch(() => haptic.error());
  }

  function onLogin(row: LoginRow) {
    haptic.select();
    const change = pickLoginChange(context, column, row.accountId);
    if (change) onPick(change);
    setLoginsOpen(false);
  }

  const modelRow = (of: string, row: ModelRow, named: boolean) => (
    <ModelLine
      key={`${of}:${row.id}`}
      provider={of}
      row={row}
      subtitle={named ? [providerTitle(of), row.subtitle].filter(Boolean).join(' · ') : row.subtitle}
      starred={starred.includes(starKey(of, row.id))}
      disabled={locked && !row.isDefault}
      onPress={() => onModel(of, row)}
      onStar={() => onStar(of, row)}
    />
  );

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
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
            { height: sheetHeight, paddingBottom: insets.bottom },
            {
              opacity: visible || !reduced ? 1 : 0,
              transform: [{ translateY: visible ? drag : reduced ? 0 : sheetHeight }],
              transitionProperty: ['opacity', 'transform'],
              // It follows the finger with no lag, and eases the rest of the time.
              transitionDuration: visible && drag ? 0 : visible ? IN_MS : OUT_MS,
              transitionTimingFunction: EASE_OUT,
            },
          ]}
        >
          <View
            style={styles.grabArea}
            accessibilityRole="button"
            accessibilityLabel="Close"
            accessible
            onAccessibilityTap={onClose}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => {
              grab.current = { y: e.nativeEvent.pageY, at: e.nativeEvent.timestamp };
            }}
            onResponderMove={(e) => setDrag(Math.max(0, e.nativeEvent.pageY - grab.current.y))}
            onResponderRelease={(e) => {
              const moved = e.nativeEvent.pageY - grab.current.y;
              const speed = moved / Math.max(1, e.nativeEvent.timestamp - grab.current.at);
              if (moved > CLOSE_AT || (moved > 20 && speed > 0.5)) onClose();
              setDrag(0);
            }}
            onResponderTerminate={() => setDrag(0)}
          >
            <View style={styles.grabber} />
          </View>

          {tabs.length ? (
            <View style={styles.strip}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.stripRow}>
                {tabs.map((t) => {
                  const on = t.id === column;
                  return (
                    <View key={t.id} style={styles.tabWrap}>
                      {t.id === UNPOOLED ? <View style={styles.divider} /> : null}
                      <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} hitSlop={4} style={[styles.tab, on && styles.tabOn]} onPress={() => openColumn(t.id)}>
                        <Text style={[styles.tabText, on && styles.tabTextOn]}>{t.title}</Text>
                        <Text style={[styles.tabMeta, on && styles.tabMetaOn, badgeColor(t.badge)]}>{[t.count, t.room].filter((x) => x !== undefined).join(' · ')}</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.stripRow}>
              <Pressable accessibilityRole="tab" accessibilityState={{ selected: onStarred }} hitSlop={4} style={[styles.tab, onStarred && styles.tabStarred]} onPress={() => openProvider(STARRED)}>
                <Star on={onStarred || stars.length > 0} size={15} />
                <Text style={[styles.tabText, onStarred && styles.tabTextOn]}>Starred</Text>
              </Pressable>
              <View style={styles.divider} />
              {providersIn(context, column).map((p) => {
                const on = !searching && provider === p;
                return (
                  <Pressable key={p} accessibilityRole="tab" accessibilityState={{ selected: on }} hitSlop={4} style={[styles.tab, on && styles.tabOn]} onPress={() => openProvider(p)}>
                    <ProviderMark provider={p} size={16} color={on ? theme.ink : MUTED} />
                    <Text style={[styles.tabText, on && styles.tabTextOn]}>{providerTitle(p)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.search}>
            <Icon name="magnifyingglass" size={17} color={FAINT} fallback={null} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search models"
              placeholderTextColor={FAINT}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
              accessibilityLabel="Search models"
            />
          </View>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
            {locked ? <Text style={styles.heading}>This pool sets the model for its threads.</Text> : null}
            {onStarred ? (
              stars.length ? (
                stars.map((s) => modelRow(s.provider, s.row, true))
              ) : (
                <Text style={styles.empty}>No starred models here yet. Pick a provider above and tap the star on any model.</Text>
              )
            ) : sections.length ? (
              sections.map((s) => {
                const older = s.rows.filter((r) => r.isOlder);
                return (
                  <View key={s.provider}>
                    {s.title ? <Text style={styles.heading}>{s.title}</Text> : null}
                    {s.rows.filter((r) => !r.isOlder).map((r) => modelRow(s.provider, r, false))}
                    {older.length ? <Text style={styles.heading}>Older</Text> : null}
                    {older.map((r) => modelRow(s.provider, r, false))}
                  </View>
                );
              })
            ) : (
              <Text style={styles.empty}>{searching ? 'No matching models' : 'No models available'}</Text>
            )}
          </ScrollView>

          {efforts.length ? (
            <View style={styles.effortWrap}>
              <View style={styles.effortBar}>
                {efforts.map((level) => {
                  const on = effort === level;
                  return (
                    <Pressable
                      key={level}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${effortTitle(level)} effort`}
                      style={[styles.effort, on && styles.effortOn]}
                      onPress={() => {
                        haptic.select();
                        onPick({ effort: level });
                      }}
                    >
                      <Text style={[styles.effortText, on && styles.tabTextOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                        {level === 'medium' ? 'Med' : level === 'xhigh' && efforts.length > 5 ? 'X-High' : effortTitle(level)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.footer}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: loginsOpen }} style={styles.loginLine} onPress={() => setLoginsOpen((o) => !o)}>
              <Text style={styles.loginText} numberOfLines={1}>
                {line.primary}
                {line.detail ? <Text style={styles.loginDetail}> {line.detail}</Text> : null}
              </Text>
              <View style={[styles.caret, loginsOpen && styles.caretUp]} />
            </Pressable>
            {loginsOpen ? (
              <ScrollView style={styles.logins} contentContainerStyle={styles.listContent}>
                {logins.map((r) => (
                  <LoginLine key={r.id} row={r} onPress={() => onLogin(r)} />
                ))}
              </ScrollView>
            ) : null}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function ModelLine({ provider, row, subtitle, starred, disabled, onPress, onStar }: { provider: string; row: ModelRow; subtitle?: string; starred: boolean; disabled: boolean; onPress: () => void; onStar: () => void }) {
  return (
    <View style={[styles.row, row.isSelected && styles.rowOn, disabled && styles.off]}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: row.isSelected, disabled }} disabled={disabled} style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]} onPress={onPress}>
        <View style={[styles.mark, row.isSelected && styles.markOn]}>
          <ProviderMark provider={provider} size={18} color={row.isSelected ? theme.ink : '#3A3A3C'} />
        </View>
        <View style={styles.rowText}>
          <Text style={[styles.rowTitle, row.isOlder && styles.rowTitleOlder]} numberOfLines={1}>
            {row.title}
          </Text>
          {subtitle ? (
            <Text style={styles.rowNote} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {row.isDefault ? <Text style={styles.default}>Default</Text> : null}
        {row.isSelected ? <Check /> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={starred ? `Remove ${row.title} from Starred` : `Star ${row.title}`} style={styles.star} onPress={onStar}>
        <Star on={starred} size={17} />
      </Pressable>
    </View>
  );
}

function LoginLine({ row, onPress }: { row: LoginRow; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: row.isSelected }} style={({ pressed }) => [styles.login, row.isSelected && styles.rowOn, pressed && styles.pressed]} onPress={onPress}>
      <View style={styles.loginMark}>
        {row.provider ? (
          <ProviderMark provider={row.provider} size={17} color={row.isSelected ? theme.ink : MUTED} />
        ) : (
          <Icon name="arrow.triangle.2.circlepath" size={17} color={row.isSelected ? theme.ink : MUTED} fallback={<Text style={styles.tabText}>↻</Text>} />
        )}
      </View>
      <View style={styles.rowText}>
        <Text style={styles.loginTitle} numberOfLines={1}>
          {row.title}
        </Text>
        {row.subtitle ? (
          <Text style={styles.loginNote} numberOfLines={1}>
            {row.subtitle}
          </Text>
        ) : null}
      </View>
      {row.room !== undefined ? (
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${Math.min(100, Math.max(0, row.room))}%`, backgroundColor: row.badge ? (row.badge.stop ? RED : ORANGE) : BLUE }]} />
        </View>
      ) : null}
      {row.words ? <Text style={[styles.loginNote, badgeColor(row.badge)]}>{row.words}</Text> : null}
      {row.isSelected ? <Check /> : null}
    </Pressable>
  );
}

const badgeColor = (badge: Badge | undefined) => (badge ? { color: badge.stop ? RED : ORANGE } : undefined);

function Star({ on, size }: { on: boolean; size: number }) {
  const color = on ? GOLD : FAINT;
  return <Icon name={on ? 'star.fill' : 'star'} size={size} color={color} fallback={<Text style={{ fontSize: size, color }}>{on ? '★' : '☆'}</Text>} />;
}

function Check() {
  return <Icon name="checkmark" size={17} color={BLUE} fallback={<Text style={styles.check}>✓</Text>} />;
}

// The picker keeps the colors of Threadbear's own: grey on grey, a gold star, a blue tick.
const SHEET = '#F2F2F7';
const FILL = '#E8E8ED';
const FILL_ON = '#D8D8DD';
const LINE = '#DDDDE2';
const MUTED = '#6E6E73';
const FAINT = '#8E8E93';
const GOLD = '#B88A1F';
const BLUE = '#007AFF';
const ORANGE = '#C76A00';
const RED = theme.danger;

const styles = StyleSheet.create({
  layer: { flex: 1, justifyContent: 'flex-end' },
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.28)' },
  sheet: { backgroundColor: SHEET, borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' },
  grabArea: { height: 26, alignItems: 'center', paddingTop: 7 },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: '#B9B9BF' },
  strip: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: LINE },
  stripRow: { alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 8, paddingTop: 4 },
  tabWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 36, paddingHorizontal: 14, borderRadius: radius.sm, backgroundColor: FILL },
  tabOn: { backgroundColor: FILL_ON },
  tabStarred: { backgroundColor: '#E9E2D2' },
  tabText: { fontSize: 15, color: MUTED },
  tabTextOn: { fontWeight: '600', color: theme.ink },
  tabMeta: { fontSize: 13, color: FAINT, fontVariant: ['tabular-nums'] },
  tabMetaOn: { color: '#3A3A3C' },
  divider: { width: 1, height: 20, backgroundColor: LINE },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, marginHorizontal: 12, marginTop: 2, marginBottom: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#E3E3E8' },
  searchInput: { flex: 1, height: 44, fontSize: 17, color: theme.ink },
  list: { flex: 1, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
  listContent: { paddingHorizontal: space.sm, paddingVertical: space.xs, gap: 2 },
  heading: { fontSize: 13, fontWeight: '500', color: MUTED, paddingHorizontal: space.sm, paddingTop: space.sm, paddingBottom: 4 },
  empty: { fontSize: 15, lineHeight: 21, color: MUTED, textAlign: 'center', paddingHorizontal: 20, paddingVertical: 28 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.sm },
  rowOn: { backgroundColor: '#DFDFE4' },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.6 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingLeft: space.sm, paddingVertical: 9 },
  mark: { width: 36, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E3E3E8' },
  markOn: { backgroundColor: '#C9C9CF' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 17, fontWeight: '600', color: theme.ink },
  rowTitleOlder: { fontWeight: '500', color: '#3A3A3C' },
  rowNote: { fontSize: 15, color: MUTED },
  default: { fontSize: 12, fontWeight: '500', color: MUTED },
  star: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  check: { fontSize: 17, fontWeight: '700', color: BLUE },
  effortWrap: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE, paddingHorizontal: 12, paddingVertical: 10 },
  effortBar: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: 11, backgroundColor: '#E5E5EA' },
  effort: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2, borderRadius: 8 },
  effortOn: { backgroundColor: theme.bg, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 1.5, shadowOffset: { width: 0, height: 1 } },
  effortText: { fontSize: 15, color: MUTED },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
  loginLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 50, paddingHorizontal: space.md },
  loginText: { flex: 1, fontSize: 15, color: '#3A3A3C' },
  loginDetail: { color: MUTED },
  // A drawn arrow: two sides of a small square, turned.
  caret: { width: 8, height: 8, marginBottom: 4, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: FAINT, transform: [{ rotate: '45deg' }] },
  caretUp: { marginBottom: -4, transform: [{ rotate: '225deg' }] },
  logins: { maxHeight: 260, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
  login: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: space.sm, paddingVertical: 8, borderRadius: 9 },
  loginMark: { width: 24, alignItems: 'center' },
  loginTitle: { fontSize: 17, fontWeight: '500', color: theme.ink },
  loginNote: { fontSize: 13, color: MUTED, fontVariant: ['tabular-nums'] },
  bar: { width: 40, height: 5, borderRadius: 3, backgroundColor: LINE, overflow: 'hidden' },
  barFill: { height: 5, borderRadius: 3 },
});

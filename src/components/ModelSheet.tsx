// New and open threads share this picker. Each opening starts with available favorites.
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
  ALL_MODELS,
  type Badge,
  type LoginRow,
  type ModelRow,
  type PickerChange,
  type PickerContext,
} from '../lib/model-picker';
import { effortTitle } from '../lib/models';
import { EASE_OUT, haptic } from '../lib/motion';
import { edge, theme, themed, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';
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
  // opening starts fresh, with the current pool’s favorites.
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
  const accent = useAccent();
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
  const [menu, setMenu] = useState<'Pool' | 'Effort' | 'Login' | null>(null);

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
  const pool = tabs.find((t) => t.id === column);
  const loading = saved === undefined && pickedProvider === null;
  const browse = !onStarred && !loading;
  const sections = browse ? modelSections(context, column, provider, query) : [];
  const back = () => (menu ? setMenu(null) : browse && stars.length ? openProvider(null) : onClose());
  const efforts = effortsOf(context);
  const effort = effortOf(context);
  const line = loginLine(context);
  const logins = loginRows(context, column, provider, now);
  const locked = isLocked(context, column);

  const visible = open && painted;
  const sheetHeight = Math.round(height * 0.84);

  function openColumn(id: string) {
    haptic.select();
    setMenu(null);
    setQuery('');
    setPickedProvider(null);
    setPickedColumn(id);
  }

  function openProvider(id: string | null) {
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
    if (browse && !pickedProvider) setPickedProvider(ALL_MODELS);
    saveStars({ token, models: toggleStar(starred, of, row.id) }).catch(() => haptic.error());
  }

  function onLogin(row: LoginRow) {
    haptic.select();
    const change = pickLoginChange(context, column, row.accountId);
    if (change) onPick(change);
    setMenu(null);
  }

  const modelRow = (of: string, row: ModelRow, named: boolean) => (
    <ModelLine
      key={`${of}:${row.id}`}
      provider={of}
      row={row}
      subtitle={[named ? providerTitle(of) : undefined, row.isDefault ? 'Default' : undefined, named ? undefined : row.subtitle].filter(Boolean).join(' · ')}
      starred={starred.includes(starKey(of, row.id))}
      disabled={locked && !row.isDefault}
      onPress={() => onModel(of, row)}
      onStar={() => onStar(of, row)}
    />
  );

  return (
    <Modal transparent visible animationType="none" onRequestClose={back}>
      <View style={styles.layer} pointerEvents={open ? 'auto' : 'none'}>
        <Animated.View
          style={[
            styles.dim,
            { opacity: visible ? 1 : 0, transitionProperty: 'opacity', transitionDuration: visible ? IN_MS : OUT_MS, transitionTimingFunction: EASE_OUT },
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={onClose} />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { maxHeight: sheetHeight, height: browse && !menu ? sheetHeight : undefined, paddingBottom: Math.max(12, insets.bottom) },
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

          <View style={styles.header}>
            <Text style={styles.title}>{menu ?? (browse ? 'Choose a model' : 'Starred models')}</Text>
            <Pressable accessibilityRole="button" style={styles.tab} onPress={menu ? back : onClose}>
              <Text style={styles.tabText}>{menu ? 'Back' : 'Done'}</Text>
            </Pressable>
          </View>
          {menu ? (
            <ScrollView key={menu} style={styles.list} contentContainerStyle={styles.listContent}>
              {menu === 'Pool' ? (
                tabs.map((t) => (
                  <Pressable
                    key={t.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: t.id === column }}
                    style={styles.option}
                    onPress={() => openColumn(t.id)}
                  >
                    <Text style={styles.label} numberOfLines={1}>
                      {t.title}
                    </Text>
                    <Text style={[styles.detail, badgeColor(t.badge)]}>
                      {[t.count === 1 ? '1 login' : t.count + ' logins', t.room].filter(Boolean).join(' · ')}
                    </Text>
                    {t.id === column ? <Check /> : null}
                  </Pressable>
                ))
              ) : menu === 'Effort' ? (
                efforts.map((level) => (
                  <Pressable
                    key={level}
                    accessibilityRole="button"
                    accessibilityState={{ selected: level === effort }}
                    style={styles.option}
                    onPress={() => {
                      haptic.select();
                      onPick({ effort: level });
                      setMenu(null);
                    }}
                  >
                    <Text style={styles.label}>{effortTitle(level)}</Text>
                    {effort === level ? <Check /> : null}
                  </Pressable>
                ))
              ) : (
                <>
                  {line.detail ? (
                    <Text style={styles.heading}>
                      {line.primary} {line.detail}
                    </Text>
                  ) : null}
                  {logins.map((r) => (
                    <LoginLine key={r.id} row={r} onPress={() => onLogin(r)} />
                  ))}
                </>
              )}
            </ScrollView>
          ) : (
            <>
              <View style={styles.tools}>
                {pool ? (
                  <Pressable accessibilityRole="button" style={[styles.tab, { flexShrink: 1 }]} onPress={() => setMenu('Pool')}>
                    <Text style={[styles.tabText, { flexShrink: 1 }]} numberOfLines={1}>
                      {pool.title}
                    </Text>
                    {pool.room ? (
                      <Text style={[styles.detail, badgeColor(pool.badge)]}>
                        {pool.room}
                        {pool.badge ? '' : ' left'}
                      </Text>
                    ) : null}
                    <View style={styles.caret} />
                  </Pressable>
                ) : null}
                {!loading && (onStarred || stars.length > 0) ? (
                  <Pressable accessibilityRole="button" style={styles.tab} onPress={() => openProvider(onStarred ? ALL_MODELS : null)}>
                    <Text style={styles.tabText}>{onStarred ? 'All models' : 'Starred'}</Text>
                    <View style={styles.next} />
                  </Pressable>
                ) : null}
              </View>
              {browse ? (
                <>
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

                  <View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.stripRow}>
                      {[ALL_MODELS, ...providersIn(context, column)].map((id) => {
                        const selected = (searching ? ALL_MODELS : (provider ?? ALL_MODELS)) === id;
                        return (
                          <Pressable
                            key={id}
                            accessibilityRole="tab"
                            accessibilityState={{ selected }}
                            style={[styles.tab, selected && { backgroundColor: accent.fill }]}
                            onPress={() => openProvider(id)}
                          >
                            <Text style={[styles.tabText, selected && { color: accent.ink }]}>{id === ALL_MODELS ? 'All' : providerTitle(id)}</Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                </>
              ) : null}
              <ScrollView
                key={column + ':' + (searching ? 'search' : (provider ?? ALL_MODELS))}
                style={[styles.list, browse && { flexGrow: 1, flexBasis: 0 }]}
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                automaticallyAdjustKeyboardInsets
              >
                {locked ? <Text style={styles.heading}>This pool sets the model for its threads.</Text> : null}
                {loading ? (
                  <Text style={styles.empty}>Loading models…</Text>
                ) : onStarred ? (
                  stars.map((s) => modelRow(s.provider, s.row, true))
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

              <View style={styles.footer}>
                {efforts.length ? (
                  <Pressable accessibilityRole="button" style={styles.option} onPress={() => setMenu('Effort')}>
                    <Text style={styles.label}>Effort</Text>
                    <Text style={styles.value}>{effortTitle(effort) || 'Default'}</Text>
                    <View style={styles.next} />
                  </Pressable>
                ) : null}
                <Pressable accessibilityRole="button" style={styles.option} onPress={() => setMenu('Login')}>
                  <Text style={styles.label}>Login</Text>
                  <Text numberOfLines={1} style={styles.value}>
                    {line.primary.replace(/^Login: /, '')}
                  </Text>
                  <View style={styles.next} />
                </Pressable>
              </View>
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

function ModelLine({
  provider,
  row,
  subtitle,
  starred,
  disabled,
  onPress,
  onStar,
}: {
  provider: string;
  row: ModelRow;
  subtitle?: string;
  starred: boolean;
  disabled: boolean;
  onPress: () => void;
  onStar: () => void;
}) {
  return (
    <View style={[styles.row, row.isSelected && styles.rowOn, disabled && styles.off]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: row.isSelected, disabled }}
        disabled={disabled}
        style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
        onPress={onPress}
      >
        <ProviderMark provider={provider} size={26} color={theme.ink} />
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
        {row.isSelected ? <Check /> : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={starred ? `Remove ${row.title} from Starred` : `Star ${row.title}`}
        style={styles.star}
        onPress={onStar}
      >
        <Star on={starred} size={17} />
      </Pressable>
    </View>
  );
}

function LoginLine({ row, onPress }: { row: LoginRow; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: row.isSelected }}
      style={({ pressed }) => [styles.login, row.isSelected && styles.rowOn, pressed && styles.pressed]}
      onPress={onPress}
    >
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
          <View
            style={[
              styles.barFill,
              { width: `${Math.min(100, Math.max(0, row.room))}%`, backgroundColor: row.badge ? (row.badge.stop ? RED : ORANGE) : theme.ink },
            ]}
          />
        </View>
      ) : null}
      {row.words ? <Text style={[styles.loginNote, badgeColor(row.badge)]}>{row.words}</Text> : null}
      {row.isSelected ? <Check /> : null}
    </Pressable>
  );
}

const badgeColor = (badge: Badge | undefined) => (badge ? { color: badge.stop ? RED : ORANGE } : undefined);

function Star({ on, size }: { on: boolean; size: number }) {
  const color = on ? theme.ink : FAINT;
  return <Icon name={on ? 'star.fill' : 'star'} size={size} color={color} fallback={<Text style={{ fontSize: size, color }}>{on ? '★' : '☆'}</Text>} />;
}

function Check() {
  return <Icon name="checkmark" size={17} color={theme.ink} fallback={<Text style={styles.check}>✓</Text>} />;
}

const MUTED = theme.muted;
const FAINT = themed('#858585', '#8F98A8');
const LINE = theme.line;
const ORANGE = theme.warning;
const RED = theme.danger;

const styles = StyleSheet.create({
  layer: { flex: 1, justifyContent: 'flex-end' },
  dim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.28)' },
  sheet: { backgroundColor: theme.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' },
  grabArea: { height: 26, alignItems: 'center', paddingTop: 7 },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: themed('#B9B9BF', '#5C6370') },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, gap: 8 },
  title: { fontSize: 23, fontWeight: '700', letterSpacing: -0.6, color: theme.ink, flexShrink: 1 },
  tools: { flexDirection: 'row', gap: 8, marginHorizontal: space.md, marginVertical: 12 },
  stripRow: { gap: 8, paddingHorizontal: space.md, paddingBottom: 8 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: theme.surface },
  tabText: { fontSize: 14, fontWeight: '600', color: theme.ink },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    marginHorizontal: 12,
    marginTop: 2,
    marginBottom: 10,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: theme.surface,
  },
  searchInput: { flex: 1, height: 44, fontSize: 17, color: theme.ink },
  list: { flexShrink: 1, flexGrow: 0 },
  listContent: { paddingHorizontal: space.md, paddingVertical: space.xs, gap: 2 },
  heading: { fontSize: 13, fontWeight: '500', color: MUTED, paddingHorizontal: space.sm, paddingTop: space.sm, paddingBottom: 4 },
  empty: { fontSize: 15, lineHeight: 21, color: MUTED, textAlign: 'center', paddingHorizontal: 20, paddingVertical: 28 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md },
  rowOn: { backgroundColor: theme.surface },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.6 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingLeft: space.sm, paddingVertical: 9 },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: theme.ink },
  rowTitleOlder: { fontWeight: '500', color: themed('#3A3A3C', '#C3C9D4') },
  rowNote: { fontSize: 14, color: MUTED },
  star: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  check: { fontSize: 17, fontWeight: '700', color: theme.ink },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: edge.line, marginHorizontal: space.md, marginTop: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 6 },
  label: { flex: 1, fontSize: 16, color: theme.ink },
  value: { maxWidth: '68%', fontSize: 16, fontWeight: '600', color: theme.ink },
  detail: { fontSize: 13, color: MUTED },
  caret: { width: 7, height: 7, marginBottom: 4, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: edge.ring, transform: [{ rotate: '45deg' }] },
  next: { width: 8, height: 8, borderRightWidth: 1.5, borderTopWidth: 1.5, borderColor: edge.ring, transform: [{ rotate: '45deg' }] },
  login: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: space.sm, paddingVertical: 8, borderRadius: 9 },
  loginMark: { width: 24, alignItems: 'center' },
  loginTitle: { fontSize: 17, fontWeight: '500', color: theme.ink },
  loginNote: { fontSize: 13, color: MUTED, fontVariant: ['tabular-nums'] },
  bar: { width: 40, height: 5, borderRadius: 3, backgroundColor: LINE, overflow: 'hidden' },
  barFill: { height: 5, borderRadius: 3 },
});

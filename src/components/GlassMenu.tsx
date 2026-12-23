// The app's one menu: icons and words on Apple's Liquid Glass, growing out of
// the button that opened it. It's drawn once, over every screen, and anything
// opens it with useMenu(). Before iOS 26, or on a build without the glass
// module, it's a solid card.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View, useColorScheme, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { requireOptionalNativeModule } from 'expo';
import { GlassView } from 'expo-glass-effect';
import { MENU_WIDTH, placeMenu, type Rect } from '../lib/menu-place';
import { EASE_OUT, haptic } from '../lib/motion';
import { edge, theme, space } from '../lib/theme';
import { Icon } from './Icon';

const glass = requireOptionalNativeModule<{ isGlassEffectAPIAvailable?: boolean }>('ExpoGlassEffect')?.isGlassEffectAPIAvailable === true;

// Closing is quicker than opening. Both are transitions, so a tap halfway
// turns the menu round from where it is instead of restarting it.
const IN_MS = 200;
const OUT_MS = 130;

export type MenuItem = { label: string; icon?: ComponentProps<typeof Icon>['name']; danger?: boolean; onPress: () => void };
export type Menu = {
  anchor: Rect;
  // Next to the anchor instead of over it, for a hold on something you should still see.
  beside?: boolean;
  title?: string;
  // Each group sits apart from the next with a thin line.
  groups: MenuItem[][];
  // Small print under the rows.
  facts?: string[];
};

const MenuContext = createContext<(menu: Menu) => void>(() => {});

// Returns the function that opens the menu. A row can open another menu: it takes this one's place.
export const useMenu = () => useContext(MenuContext);

// How far around a finger to keep clear, about half a project's bot.
const REACH = 56;

// Where the pressed button is on screen. A hold fires late, once the event has
// let go of its view, so then it's the space around the finger.
export function anchorOf(e: GestureResponderEvent): Rect {
  const box = (e.currentTarget as unknown as { getBoundingClientRect?: () => Rect } | null)?.getBoundingClientRect?.();
  if (box) return { x: box.x, y: box.y, width: box.width, height: box.height };
  const { pageX, pageY } = e.nativeEvent;
  return { x: pageX - REACH, y: pageY - REACH, width: REACH * 2, height: REACH * 2 };
}

export function MenuProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [open, setOpen] = useState(false);

  const show = useCallback((next: Menu) => {
    Keyboard.dismiss();
    setMenu(next);
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  // It stays in the tree while it closes. Opening again before then cancels this.
  useEffect(() => {
    if (open) return;
    const gone = setTimeout(() => setMenu(null), OUT_MS + 40);
    return () => clearTimeout(gone);
  }, [open]);

  return (
    <MenuContext.Provider value={show}>
      {children}
      {menu ? <MenuCard menu={menu} open={open} onClose={close} /> : null}
    </MenuContext.Provider>
  );
}

function MenuCard({ menu, open, onClose }: { menu: Menu; open: boolean; onClose: () => void }) {
  const reduced = useReducedMotion();
  const dark = useColorScheme() === 'dark';
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The rows' real height, which larger text sizes change. Until it's known the menu stays hidden.
  const [height, setHeight] = useState(0);
  const at = useMemo(
    () => placeMenu(menu.anchor, height, { width: window.width, height: window.height, top: insets.top, bottom: insets.bottom }, menu.beside),
    [menu, height, window, insets],
  );
  const visible = open && height > 0;
  const timing = { transitionDuration: visible ? IN_MS : OUT_MS, transitionTimingFunction: EASE_OUT };

  return (
    // Not a Modal: the moment it starts closing, taps go through to the screen behind it.
    <View style={styles.layer} pointerEvents={open ? 'auto' : 'none'} accessibilityViewIsModal={open} onAccessibilityEscape={onClose}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close menu" onPress={onClose} />
      <Animated.View
        style={[
          styles.menu,
          { left: at.left, top: at.top, maxHeight: at.maxHeight, transformOrigin: at.origin },
          { transform: [{ scale: visible || reduced ? 1 : 0.8 }], transitionProperty: 'transform', ...timing },
        ]}
      >
        {/* Glass doesn't draw under a see-through parent, so it fades itself and the rows fade apart from it. */}
        {glass ? (
          <GlassView
            style={[StyleSheet.absoluteFill, styles.round]}
            colorScheme={dark ? 'dark' : 'light'}
            glassEffectStyle={{ style: visible ? 'regular' : 'none', animate: true, animationDuration: (visible ? IN_MS : OUT_MS) / 1000 }}
          />
        ) : null}
        <Animated.View style={[styles.round, styles.clip, !glass && styles.solid, { opacity: visible ? 1 : 0, transitionProperty: 'opacity', ...timing }]}>
          <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.rows} onContentSizeChange={(_w, h) => setHeight(h)}>
            {menu.title ? <Text style={styles.title} numberOfLines={2}>{menu.title}</Text> : null}
            {menu.groups.filter((g) => g.length).map((group, i) => (
              <View key={i}>
                {i ? <View style={styles.rule} /> : null}
                {group.map((item) => (
                  <Row
                    key={item.label}
                    item={item}
                    onPress={() => {
                      // The action runs on the tap, not after the menu has finished closing.
                      onClose();
                      item.onPress();
                      haptic.tap();
                    }}
                  />
                ))}
              </View>
            ))}
            {menu.facts?.length ? (
              <View>
                <View style={styles.rule} />
                {menu.facts.map((f) => <Text key={f} style={styles.fact} numberOfLines={2}>{f}</Text>)}
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

function Row({ item, onPress }: { item: MenuItem; onPress: () => void }) {
  const color = item.danger ? theme.danger : theme.ink;
  return (
    <Pressable accessibilityRole="menuitem" accessibilityLabel={item.label} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={onPress}>
      <View style={styles.icon}>{item.icon ? <Icon name={item.icon} size={21} color={color} fallback={null} /> : null}</View>
      <Text style={[styles.label, { color }]} numberOfLines={2}>{item.label}</Text>
    </Pressable>
  );
}

const ROUND = 32;

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, zIndex: 100 },
  menu: { position: 'absolute', width: MENU_WIDTH },
  round: { borderRadius: ROUND, borderCurve: 'continuous' },
  clip: { overflow: 'hidden', maxHeight: '100%' },
  solid: { backgroundColor: theme.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: edge.line },
  rows: { paddingVertical: space.sm + 2 },
  title: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.xs, fontSize: 13, lineHeight: 18, color: theme.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44, marginHorizontal: space.sm, paddingHorizontal: space.md - 2, paddingVertical: space.xs, borderRadius: 22 },
  rowPressed: { backgroundColor: edge.line },
  icon: { width: 24, alignItems: 'center' },
  label: { flex: 1, fontSize: 17, lineHeight: 22 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: edge.line, marginVertical: space.xs, marginHorizontal: space.lg },
  fact: { paddingHorizontal: space.lg, paddingVertical: 4, fontSize: 13, lineHeight: 18, color: theme.muted },
});

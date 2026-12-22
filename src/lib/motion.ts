// Motion and haptics in one place, so every screen uses the same curves and
// the same few haptic moments. Values follow the animate-expo skill
// (aiforui.dev/skills/animate-expo).
import * as Haptics from 'expo-haptics';
import { Easing, cubicBezier } from 'react-native-reanimated';

// Strong ease-out for things entering or reacting to a press. For CSS transitions.
export const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
// The same curves for layout animations, which take an easing function.
export const EASE_OUT_FN = Easing.bezier(0.23, 1, 0.32, 1);
// The Done card's one curve, both ways.
export const EASE_CARD = cubicBezier(0.22, 1, 0.36, 1);
export const EASE_CARD_FN = Easing.bezier(0.22, 1, 0.36, 1);
export const EASE_IN_OUT_FN = Easing.bezier(0.77, 0, 0.175, 1);

// Press feedback stays under 150ms: it's felt dozens of times a day.
export const PRESS_MS = 120;

// One haptic per meaningful moment, always alongside something visible.
// Failures are ignored: haptics are off for many people and that's fine.
export const haptic = {
  // A choice ticks over: a project in the bot strip, a runner on New thread.
  select: () => Haptics.selectionAsync().catch(() => {}),
  // Stopping a running agent.
  stop: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  // A thread started, or the phone paired.
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  // A send, upload or start failed.
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
};

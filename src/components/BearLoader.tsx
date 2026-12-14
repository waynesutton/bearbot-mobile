// Launch loading screen: the blue flame bear on black while the Keychain is read.
// It stays up for a short minimum so it never flickers, then fades out over the app.
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

const BLUE = '#5CC2FF';
const ICON = 168;
// Long enough to see the bear, short enough that a paired phone feels instant.
const MIN_VISIBLE_MS = 1400;

export function BearLoader({ done, onFinish }: { done: boolean; onFinish: () => void }) {
  // Animated values made once; useState keeps them stable without reading refs in render.
  const [v] = useState(() => ({
    fadeIn: new Animated.Value(0),
    fadeOut: new Animated.Value(1),
    float: new Animated.Value(0),
    ripples: [new Animated.Value(0), new Animated.Value(0)],
    dots: [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)],
  }));
  const { fadeIn, fadeOut, float, ripples, dots } = v;
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    const ease = Easing.inOut(Easing.sin);

    const loops = [
      Animated.loop(
        Animated.sequence([
          Animated.timing(float, { toValue: 1, duration: 1300, easing: ease, useNativeDriver: true }),
          Animated.timing(float, { toValue: 0, duration: 1300, easing: ease, useNativeDriver: true }),
        ]),
      ),
      // Two rings, half a beat apart, so a pulse always leaves the bear.
      ...ripples.map((r, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(i * 1100),
            Animated.timing(r, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(r, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
        ),
      ),
      ...dots.map((d, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(i * 180),
            Animated.timing(d, { toValue: 1, duration: 360, easing: ease, useNativeDriver: true }),
            Animated.timing(d, { toValue: 0, duration: 360, easing: ease, useNativeDriver: true }),
            Animated.delay((2 - i) * 180),
          ]),
        ),
      ),
    ];

    Animated.timing(fadeIn, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    loops.forEach((l) => l.start());
    return () => {
      clearTimeout(timer);
      loops.forEach((l) => l.stop());
    };
  }, [fadeIn, float, ripples, dots]);

  useEffect(() => {
    if (!done || !minElapsed) return;
    Animated.timing(fadeOut, { toValue: 0, duration: 380, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (finished) onFinish();
    });
  }, [done, minElapsed, fadeOut, onFinish]);

  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });

  return (
    <Animated.View style={[styles.root, { opacity: fadeOut }]} accessibilityLabel="Loading Bearbot">
      <StatusBar style="light" />
      {/* The bear starts exactly where the native splash drew it (centered, ICON wide), so the hand-off has no jump. */}
      <View style={styles.stage}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.stageCenter, { opacity: fadeIn }]}>
          {ripples.map((r, i) => (
            <Animated.View
              key={i}
              style={[
                styles.ring,
                {
                  opacity: r.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.55, 0] }),
                  transform: [{ scale: r.interpolate({ inputRange: [0, 1], outputRange: [1, 1.75] }) }],
                },
              ]}
            />
          ))}
        </Animated.View>
        <Animated.View style={[styles.iconWrap, { transform: [{ translateY }] }]}>
          <Image source={require('../../assets/icon.png')} style={styles.icon} />
        </Animated.View>
      </View>

      <Animated.View style={[styles.caption, { opacity: fadeIn }]}>
        <Text style={styles.title}>Bearbot</Text>
        <View style={styles.dots}>
          {dots.map((d, i) => (
            <Animated.View
              key={i}
              style={[
                styles.dot,
                {
                  opacity: d.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }),
                  transform: [{ scale: d.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] }) }],
                },
              ]}
            />
          ))}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  stage: { width: ICON * 1.9, height: ICON * 1.9, alignItems: 'center', justifyContent: 'center' },
  stageCenter: { alignItems: 'center', justifyContent: 'center' },
  // Below the centered bear, out of the layout so it never pushes the bear up.
  caption: { position: 'absolute', top: '50%', marginTop: ICON * 0.95, alignItems: 'center' },
  ring: {
    position: 'absolute',
    width: ICON,
    height: ICON,
    borderRadius: ICON * 0.2237,
    borderWidth: 1.5,
    borderColor: BLUE,
  },
  iconWrap: {
    borderRadius: ICON * 0.2237,
    shadowColor: BLUE,
    shadowOpacity: 0.45,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 0 },
  },
  icon: { width: ICON, height: ICON, borderRadius: ICON * 0.2237 },
  title: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', letterSpacing: 0.5, marginTop: 4 },
  dots: { flexDirection: 'row', gap: 8, marginTop: 14 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: BLUE },
});

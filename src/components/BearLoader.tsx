// Launch screen held in JS while the Keychain is read: just the bear on black.
// It uses the same image, size and spot as the native splash (app.json,
// expo-splash-screen imageWidth), so the hand-off is invisible. Nothing moves.
import { Image, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

export const LAUNCH_BG = '#000000';
// Keep equal to imageWidth in app.json's expo-splash-screen config.
const SIZE = 186;

export function BearLoader() {
  return (
    <View style={styles.root} accessibilityLabel="Loading Bearbot">
      <StatusBar style="light" />
      <Image source={require('../../assets/splash-icon.png')} style={styles.bear} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: LAUNCH_BG, alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  bear: { width: SIZE, height: SIZE },
});

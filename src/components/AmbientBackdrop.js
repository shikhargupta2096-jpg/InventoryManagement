import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';

/**
 * Whisper-soft ambient showroom lighting behind translucent glass cards.
 * Zero elevation, non-interactive, sits strictly behind screen content.
 */
export default function AmbientBackdrop() {
  const { theme } = useTheme();

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[theme.colors.glowWarm, 'rgba(245, 176, 20, 0)']}
        locations={[0, 0.72]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.85, y: 0.55 }}
        style={styles.warmWash}
      />
      <LinearGradient
        colors={[theme.colors.glowCool, 'rgba(147, 197, 253, 0)']}
        locations={[0, 0.7]}
        start={{ x: 0.95, y: 0.08 }}
        end={{ x: 0.2, y: 0.55 }}
        style={styles.coolWash}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  warmWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 360,
  },
  coolWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
  },
});

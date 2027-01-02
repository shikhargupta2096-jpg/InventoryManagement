import React from 'react';
import { Platform, View, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../context/ThemeContext';

/**
 * Frosted glass surface.
 * Uses native `BlurView` on iOS; on Android uses a guaranteed plain-View
 * tinted specular surface (avoiding `dimezisBlurView` + `BlurTargetView`
 * self-recursion and `react-native-screens` native crashes on SDK 58 / RN 0.88).
 */
export default function GlassSurface({
  intensity = 42,
  tint,
  tintColor,
  style,
  children,
  ...rest
}) {
  const { theme } = useTheme();
  const resolvedTint = tint || (theme.isDark ? 'dark' : 'light');

  if (Platform.OS !== 'ios') {
    return (
      <View
        {...rest}
        style={[
          tintColor ? { backgroundColor: tintColor } : null,
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <View {...rest} style={[styles.base, style]}>
      <BlurView
        pointerEvents="none"
        intensity={intensity}
        tint={resolvedTint}
        style={StyleSheet.absoluteFill}
      />
      {tintColor ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: tintColor }]}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
});

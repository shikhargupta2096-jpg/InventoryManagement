import React from 'react';
import { Platform, View, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../context/ThemeContext';

/**
 * Hardware-accelerated frosted glass surface powered by expo-blur.
 * On Android 12+ (SDK 31+) uses native RenderEffect via `dimezisBlurViewSdk31Plus`
 * whenever a sibling `blurTarget` ref is supplied; gracefully falls back to a
 * tinted translucent layer (no warning, no crash) on older Android or Dialog Modals.
 */
export default function GlassSurface({
  blurTarget = null,
  intensity = 42,
  tint,
  tintColor,
  style,
  children,
  ...rest
}) {
  const { theme } = useTheme();
  const resolvedTint = tint || (theme.isDark ? 'dark' : 'light');
  const canBlurAndroid = Platform.OS === 'android' && Boolean(blurTarget);
  const useLiveBlur = Platform.OS === 'ios' || canBlurAndroid;

  if (!useLiveBlur) {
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
    <BlurView
      {...rest}
      blurTarget={Platform.OS === 'android' ? blurTarget : undefined}
      blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
      blurReductionFactor={Platform.OS === 'android' ? 4 : undefined}
      intensity={intensity}
      tint={resolvedTint}
      style={[styles.base, style]}
    >
      {tintColor ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: tintColor }]}
        />
      ) : null}
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
});

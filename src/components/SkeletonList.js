import React, { useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { useTheme } from '../context/ThemeContext';

export default function SkeletonList({ count = 5 }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.85,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <View style={styles.container}>
      {Array.from({ length: count }).map((_, i) => (
        <Animated.View key={i} style={[styles.card, { opacity }]}>
          <View style={styles.iconBlock} />
          <View style={styles.lines}>
            <View style={[styles.line, { width: '68%', height: 12 }]} />
            <View style={[styles.line, { width: '40%', height: 10 }]} />
            <View style={styles.chipRow}>
              <View style={[styles.chip, { width: 34 }]} />
              <View style={[styles.chip, { width: 48 }]} />
              <View style={[styles.chip, { width: 58 }]} />
            </View>
          </View>
          <View style={styles.stepperBlock} />
        </Animated.View>
      ))}
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.s,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: 12,
      marginBottom: 10,
      gap: 12,
    },
    iconBlock: {
      width: 42,
      height: 42,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
    },
    lines: {
      flex: 1,
      gap: 7,
    },
    line: {
      borderRadius: 4,
      backgroundColor: theme.colors.surfaceElevated,
    },
    chipRow: {
      flexDirection: 'row',
      gap: 6,
    },
    chip: {
      height: 16,
      borderRadius: 4,
      backgroundColor: theme.colors.surfaceElevated,
    },
    stepperBlock: {
      width: 72,
      height: 30,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
    },
  });

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';

const TRACK_PADDING = 3;

export default function SlidingSegmentedControl({
  segments,
  selectedKey,
  onSelect,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [trackWidth, setTrackWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  const hasInitialized = useRef(false);

  const count = segments.length || 1;
  const innerWidth = Math.max(0, trackWidth - TRACK_PADDING * 2);
  const segmentWidth = innerWidth / count;
  const activeIndex = Math.max(
    0,
    segments.findIndex((s) => s.key === selectedKey)
  );

  useEffect(() => {
    if (segmentWidth <= 0) return;

    const targetX = activeIndex * segmentWidth;

    if (!hasInitialized.current) {
      translateX.setValue(targetX);
      hasInitialized.current = true;
      return;
    }

    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetX,
        stiffness: 480,
        damping: 32,
        mass: 0.65,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(pillScale, {
          toValue: 0.94,
          duration: 40,
          useNativeDriver: true,
        }),
        Animated.spring(pillScale, {
          toValue: 1,
          stiffness: 520,
          damping: 28,
          mass: 0.6,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [activeIndex, segmentWidth, translateX, pillScale]);

  const handleTrackLayout = (e) => {
    const measured = e.nativeEvent.layout.width;
    if (measured > 0 && measured !== trackWidth) {
      setTrackWidth(measured);
    }
  };

  return (
    <View style={styles.track} onLayout={handleTrackLayout}>
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activePill,
            {
              width: segmentWidth,
              transform: [{ translateX }, { scale: pillScale }],
            },
          ]}
        />
      ) : null}

      {segments.map((seg) => {
        const active = seg.key === selectedKey;
        return (
          <TouchableOpacity
            key={seg.key}
            style={styles.segmentBtn}
            onPress={() => {
              if (!active) {
                Haptics.selectionAsync().catch(() => {});
                onSelect?.(seg.key);
              }
            }}
            activeOpacity={0.75}
          >
            <Text style={[styles.label, active && styles.labelActive]}>
              {seg.label}
            </Text>
            {seg.count !== undefined ? (
              <Text
                style={[
                  styles.count,
                  theme.tabular,
                  active && styles.countActive,
                ]}
              >
                {seg.count}
              </Text>
            ) : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      position: 'relative',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: TRACK_PADDING,
    },
    activePill: {
      position: 'absolute',
      left: TRACK_PADDING,
      top: TRACK_PADDING,
      bottom: TRACK_PADDING,
      borderRadius: theme.borderRadius.s,
      backgroundColor: theme.colors.primaryMuted,
      borderWidth: 1,
      borderColor: theme.colors.primaryBorder,
    },
    segmentBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 8,
      borderRadius: theme.borderRadius.s,
    },
    label: {
      color: theme.colors.textTertiary,
      fontSize: 13,
      fontFamily: theme.fonts.medium,
    },
    labelActive: {
      color: theme.colors.primary,
      fontFamily: theme.fonts.semibold,
    },
    count: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontWeight: '600',
    },
    countActive: {
      color: theme.colors.primary,
    },
  });

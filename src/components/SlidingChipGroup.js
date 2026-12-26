import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';

const SPRING_CONFIG = {
  stiffness: 480,
  damping: 32,
  mass: 0.65,
  useNativeDriver: false,
};

/**
 * Reusable sliding pill highlight for both:
 * - horizontal scrollable chip bars (`horizontal={true}`)
 * - multi-row wrapping chip/icon grids (`horizontal={false}`)
 *
 * Uses exact per-item layout measurements so the amber pill glides
 * smoothly across variable-width chips and across rows.
 */
export default function SlidingChipGroup({
  items,
  selectedKey,
  onSelect,
  renderItem,
  horizontal = false,
  contentContainerStyle,
  gap = 7,
  pillRadius,
  itemStyle,
  allowDeselect = false,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const scrollRef = useRef(null);
  const layoutsRef = useRef({});
  const [layoutVersion, setLayoutVersion] = useState(0);

  const animX = useRef(new Animated.Value(0)).current;
  const animY = useRef(new Animated.Value(0)).current;
  const animW = useRef(new Animated.Value(0)).current;
  const animH = useRef(new Animated.Value(0)).current;
  const animOpacity = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  const hasInitialized = useRef(false);

  const resolvedRadius =
    pillRadius !== undefined ? pillRadius : theme.borderRadius.pill;

  useEffect(() => {
    const target = selectedKey ? layoutsRef.current[selectedKey] : null;

    if (!target) {
      Animated.timing(animOpacity, {
        toValue: 0,
        duration: 120,
        useNativeDriver: false,
      }).start();
      return;
    }

    if (!hasInitialized.current) {
      animX.setValue(target.x);
      animY.setValue(target.y);
      animW.setValue(target.width);
      animH.setValue(target.height);
      animOpacity.setValue(1);
      hasInitialized.current = true;
      return;
    }

    if (horizontal && scrollRef.current) {
      scrollRef.current.scrollTo({
        x: Math.max(0, target.x - 48),
        animated: true,
      });
    }

    Animated.parallel([
      Animated.spring(animX, { toValue: target.x, ...SPRING_CONFIG }),
      Animated.spring(animY, { toValue: target.y, ...SPRING_CONFIG }),
      Animated.spring(animW, { toValue: target.width, ...SPRING_CONFIG }),
      Animated.spring(animH, { toValue: target.height, ...SPRING_CONFIG }),
      Animated.timing(animOpacity, {
        toValue: 1,
        duration: 85,
        useNativeDriver: false,
      }),
      Animated.sequence([
        Animated.timing(pillScale, {
          toValue: 0.93,
          duration: 40,
          useNativeDriver: false,
        }),
        Animated.spring(pillScale, {
          toValue: 1,
          stiffness: 520,
          damping: 28,
          mass: 0.6,
          useNativeDriver: false,
        }),
      ]),
    ]).start();
  }, [
    selectedKey,
    layoutVersion,
    horizontal,
    animX,
    animY,
    animW,
    animH,
    animOpacity,
    pillScale,
  ]);

  const handleItemLayout = (key, e) => {
    const { x, y, width, height } = e.nativeEvent.layout;
    const prev = layoutsRef.current[key];
    if (
      !prev ||
      Math.abs(prev.x - x) > 0.5 ||
      Math.abs(prev.y - y) > 0.5 ||
      Math.abs(prev.width - width) > 0.5 ||
      Math.abs(prev.height - height) > 0.5
    ) {
      layoutsRef.current[key] = { x, y, width, height };
      setLayoutVersion((v) => v + 1);
    }
  };

  const innerContent = (
    <View
      style={[
        horizontal ? styles.rowHorizontal : styles.rowWrap,
        { gap },
        contentContainerStyle,
      ]}
    >
      {/* Unselected background shells sit below the sliding pill */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.slidingPill,
          {
            borderRadius: resolvedRadius,
            opacity: animOpacity,
            left: animX,
            top: animY,
            width: animW,
            height: animH,
            transform: [{ scale: pillScale }],
          },
        ]}
      />

      {items.map((item) => {
        const key = item.key;
        const active = selectedKey === key;
        return (
          <TouchableOpacity
            key={key}
            onLayout={(e) => handleItemLayout(key, e)}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              if (allowDeselect && active) {
                onSelect?.('');
              } else {
                onSelect?.(key);
              }
            }}
            activeOpacity={0.75}
            style={[
              styles.itemBase,
              {
                borderRadius: resolvedRadius,
                backgroundColor: active
                  ? 'transparent'
                  : theme.colors.surfaceElevated,
                borderColor: active ? 'transparent' : theme.colors.border,
              },
              itemStyle,
            ]}
          >
            {renderItem(item, active)}
          </TouchableOpacity>
        );
      })}
    </View>
  );

  if (horizontal) {
    return (
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        {innerContent}
      </ScrollView>
    );
  }

  return innerContent;
}

const createStyles = (theme) =>
  StyleSheet.create({
    rowHorizontal: {
      flexDirection: 'row',
      alignItems: 'center',
      position: 'relative',
    },
    rowWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      position: 'relative',
    },
    slidingPill: {
      position: 'absolute',
      backgroundColor: theme.colors.primaryMuted,
      borderWidth: 1,
      borderColor: theme.colors.primaryBorder,
      zIndex: 3,
    },
    itemBase: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      zIndex: 1,
    },
  });

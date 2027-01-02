import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import GlassSurface from './GlassSurface';

const DOCK_PADDING_H = 6;
const DOCK_PADDING_V = 6;

const TAB_CONFIG = {
  Dashboard: {
    label: 'Overview',
    icon: 'grid-outline',
    activeIcon: 'grid',
  },
  Catalog: {
    label: 'Catalog',
    icon: 'layers-outline',
    activeIcon: 'layers',
  },
  Alerts: {
    label: 'Alerts',
    icon: 'alert-circle-outline',
    activeIcon: 'alert-circle',
  },
};

export default function FloatingTabBar({
  state,
  descriptors,
  navigation,
  blurTarget = null,
  dimmed = false,
  onDismissMenu,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12);

  const [dockWidth, setDockWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  const hasInitialized = useRef(false);

  const routeCount = state.routes.length || 1;
  const innerWidth = Math.max(0, dockWidth - DOCK_PADDING_H * 2);
  const tabWidth = innerWidth / routeCount;

  useEffect(() => {
    if (tabWidth <= 0) return;

    const targetX = state.index * tabWidth;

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
  }, [state.index, tabWidth, translateX, pillScale]);

  const handleDockLayout = (e) => {
    const measured = e.nativeEvent.layout.width;
    if (measured > 0 && measured !== dockWidth) {
      setDockWidth(measured);
    }
  };

  const fadeColors = theme.isDark
    ? ['rgba(10, 10, 10, 0)', 'rgba(10, 10, 10, 0.28)', 'rgba(10, 10, 10, 0.62)']
    : ['rgba(247, 245, 240, 0)', 'rgba(247, 245, 240, 0.30)', 'rgba(247, 245, 240, 0.64)'];

  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={fadeColors}
        locations={[0, 0.52, 1]}
        style={[styles.bottomFade, { height: bottomOffset + 84 }]}
      />

      <View
        pointerEvents="box-none"
        style={[styles.wrapper, { bottom: bottomOffset }]}
      >
        <View
          style={[
            styles.dockShadow,
            dimmed && styles.dockDimmed,
          ]}
          onLayout={handleDockLayout}
        >
          <GlassSurface
            blurTarget={blurTarget}
            intensity={46}
            tintColor={theme.colors.dockBackground}
            style={styles.dock}
          >
        {tabWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activePill,
              {
                width: tabWidth,
                transform: [{ translateX }, { scale: pillScale }],
              },
            ]}
          />
        ) : null}

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const config = TAB_CONFIG[route.name] || {
            label: options.tabBarLabel || route.name,
            icon: 'ellipse-outline',
            activeIcon: 'ellipse',
          };
          const badge = options.tabBarBadge;

          const onPress = () => {
            if (dimmed) {
              onDismissMenu?.();
              return;
            }
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              Haptics.selectionAsync().catch(() => {});
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={
                options.tabBarAccessibilityLabel || config.label
              }
              onPress={onPress}
              onLongPress={onLongPress}
              activeOpacity={0.75}
              style={styles.tabItem}
            >
              <View style={styles.iconWrap}>
                <Ionicons
                  name={isFocused ? config.activeIcon : config.icon}
                  size={19}
                  color={
                    isFocused
                      ? theme.colors.primary
                      : theme.colors.textTertiary
                  }
                />
                {badge !== undefined && badge !== null ? (
                  <View style={styles.badge}>
                    <Text style={[styles.badgeText, theme.tabular]}>
                      {badge > 99 ? '99+' : badge}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                style={[styles.label, isFocused && styles.labelActive]}
                numberOfLines={1}
              >
                {config.label}
              </Text>
            </TouchableOpacity>
          );
        })}
          </GlassSurface>
        </View>
      </View>
    </>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    bottomFade: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
    },
    wrapper: {
      position: 'absolute',
      left: 20,
      right: 20,
      alignItems: 'center',
    },
    dockShadow: {
      width: '100%',
      borderRadius: theme.borderRadius.pill,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: theme.colors.shadowOpacity,
          shadowRadius: 22,
        },
        android: {
          elevation: theme.isDark ? 14 : 8,
        },
      }),
    },
    dock: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      position: 'relative',
      borderRadius: theme.borderRadius.pill,
      borderWidth: 1,
      borderColor: theme.colors.dockBorder,
      borderTopColor: theme.colors.dockTopBorder,
      paddingHorizontal: DOCK_PADDING_H,
      paddingVertical: DOCK_PADDING_V,
    },
    dockDimmed: {
      ...Platform.select({
        android: {
          elevation: 0,
        },
      }),
    },
    activePill: {
      position: 'absolute',
      left: DOCK_PADDING_H,
      top: DOCK_PADDING_V,
      bottom: DOCK_PADDING_V,
      borderRadius: theme.borderRadius.pill,
      backgroundColor: theme.colors.primaryMuted,
      borderWidth: 1,
      borderColor: theme.colors.primaryBorder,
    },
    tabItem: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: 11,
      paddingHorizontal: 10,
      borderRadius: theme.borderRadius.pill,
    },
    iconWrap: {
      position: 'relative',
    },
    label: {
      color: theme.colors.textTertiary,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
      letterSpacing: -0.1,
    },
    labelActive: {
      color: theme.colors.primary,
    },
    badge: {
      position: 'absolute',
      top: -6,
      right: -10,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: theme.colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
      borderWidth: 1.5,
      borderColor: theme.colors.badgeBorder,
    },
    badgeText: {
      color: '#FFFFFF',
      fontSize: 9,
      fontWeight: '700',
    },
  });

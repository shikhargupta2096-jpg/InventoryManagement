import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Platform,
  BackHandler,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import GlassSurface from './GlassSurface';

const SPRING_OPEN = {
  stiffness: 340,
  damping: 26,
  mass: 0.78,
  useNativeDriver: true,
};

export default function FloatingAddMenu({
  blurTarget = null,
  onAddProduct,
  onAddCategory,
  onRecordSale,
  onRecordPurchase,
  onOpenChange,
  closeRef,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12) + 70;

  // Mounted only while opening/open/closing (no Modal allocation -> 0ms start!)
  const [rendered, setRendered] = useState(false);
  const isOpenRef = useRef(false);

  const backdropAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const item1Anim = useRef(new Animated.Value(0)).current;
  const item2Anim = useRef(new Animated.Value(0)).current;
  const item3Anim = useRef(new Animated.Value(0)).current;
  const item4Anim = useRef(new Animated.Value(0)).current;

  const openMenu = useCallback(() => {
    isOpenRef.current = true;
    onOpenChange?.(true);
    setRendered(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    backdropAnim.stopAnimation();
    rotateAnim.stopAnimation();
    item1Anim.stopAnimation();
    item2Anim.stopAnimation();
    item3Anim.stopAnimation();
    item4Anim.stopAnimation();

    Animated.parallel([
      Animated.timing(backdropAnim, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(rotateAnim, {
        toValue: 1,
        stiffness: 360,
        damping: 22,
        mass: 0.72,
        useNativeDriver: true,
      }),
      Animated.stagger(24, [
        Animated.spring(item1Anim, { toValue: 1, ...SPRING_OPEN }),
        Animated.spring(item2Anim, { toValue: 1, ...SPRING_OPEN }),
        Animated.spring(item3Anim, { toValue: 1, ...SPRING_OPEN }),
        Animated.spring(item4Anim, { toValue: 1, ...SPRING_OPEN }),
      ]),
    ]).start();
  }, [
    backdropAnim,
    rotateAnim,
    item1Anim,
    item2Anim,
    item3Anim,
    item4Anim,
    onOpenChange,
  ]);

  const closeMenu = useCallback(
    (onDone) => {
      if (!isOpenRef.current) {
        onDone?.();
        return;
      }
      isOpenRef.current = false;
      onOpenChange?.(false);

      backdropAnim.stopAnimation();
      rotateAnim.stopAnimation();
      item1Anim.stopAnimation();
      item2Anim.stopAnimation();
      item3Anim.stopAnimation();
      item4Anim.stopAnimation();

      const closeTiming = {
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      };

      Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 150,
          ...closeTiming,
        }),
        Animated.timing(rotateAnim, {
          toValue: 0,
          duration: 150,
          ...closeTiming,
        }),
        Animated.timing(item4Anim, {
          toValue: 0,
          duration: 85,
          ...closeTiming,
        }),
        Animated.timing(item3Anim, {
          toValue: 0,
          duration: 100,
          ...closeTiming,
        }),
        Animated.timing(item2Anim, {
          toValue: 0,
          duration: 115,
          ...closeTiming,
        }),
        Animated.timing(item1Anim, {
          toValue: 0,
          duration: 135,
          ...closeTiming,
        }),
      ]).start(({ finished }) => {
        if (finished && !isOpenRef.current) {
          setRendered(false);
        }
        onDone?.();
      });
    },
    [
      backdropAnim,
      rotateAnim,
      item1Anim,
      item2Anim,
      item3Anim,
      item4Anim,
      onOpenChange,
    ]
  );

  useEffect(() => {
    if (closeRef) {
      closeRef.current = () => closeMenu();
    }
  }, [closeRef, closeMenu]);

  const toggleMenu = useCallback(() => {
    if (isOpenRef.current) {
      closeMenu();
    } else {
      openMenu();
    }
  }, [closeMenu, openMenu]);

  // Dismiss cleanly on Android hardware back button
  useEffect(() => {
    if (!rendered) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isOpenRef.current) return false;
      closeMenu();
      return true;
    });
    return () => sub.remove();
  }, [rendered, closeMenu]);

  const handleSelect = (callback) => {
    Haptics.selectionAsync().catch(() => {});
    closeMenu(() => {
      callback?.();
    });
  };

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const itemStyle = (animValue, offset) => ({
    opacity: animValue,
    transform: [
      {
        translateY: animValue.interpolate({
          inputRange: [0, 1],
          outputRange: [offset, 0],
        }),
      },
      {
        scale: animValue.interpolate({
          inputRange: [0, 1],
          outputRange: [0.86, 1],
        }),
      },
    ],
  });

  return (
    <>
      {/* In-tree live blur backdrop (NO Modal, NO Android elevation -> smooth & zero gray box) */}
      {rendered ? (
        <Animated.View
          style={[styles.backdrop, { opacity: backdropAnim }]}
          pointerEvents={isOpenRef.current ? 'auto' : 'none'}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={() => closeMenu()}
          onTouchStart={() => closeMenu()}
        >
          <GlassSurface
            blurTarget={blurTarget}
            intensity={36}
            tintColor={theme.colors.blurBackdropTint}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}

      <View
        pointerEvents="box-none"
        style={[styles.anchor, { bottom: bottomOffset }]}
      >
        {rendered ? (
          <View
            pointerEvents={isOpenRef.current ? 'box-none' : 'none'}
            style={styles.menuList}
          >
            {onRecordPurchase ? (
              <Animated.View style={itemStyle(item4Anim, 28)}>
                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => handleSelect(onRecordPurchase)}
                  style={styles.menuRowShadow}
                >
                  <GlassSurface
                    blurTarget={blurTarget}
                    intensity={50}
                    tintColor={theme.colors.menuSurface}
                    style={styles.menuRow}
                  >
                    <Text style={styles.menuLabel}>Record Purchase</Text>
                    <View style={styles.menuIconCircle}>
                      <Ionicons
                        name="bag-add-outline"
                        size={18}
                        color={theme.colors.primary}
                      />
                    </View>
                  </GlassSurface>
                </TouchableOpacity>
              </Animated.View>
            ) : null}

            {onRecordSale ? (
              <Animated.View style={itemStyle(item3Anim, 24)}>
                <TouchableOpacity
                  activeOpacity={0.82}
                  onPress={() => handleSelect(onRecordSale)}
                  style={styles.menuRowShadow}
                >
                  <GlassSurface
                    blurTarget={blurTarget}
                    intensity={50}
                    tintColor={theme.colors.menuSurface}
                    style={styles.menuRow}
                  >
                    <Text style={styles.menuLabel}>Record Sale</Text>
                    <View style={styles.menuIconCircle}>
                      <Ionicons
                        name="receipt-outline"
                        size={18}
                        color={theme.colors.primary}
                      />
                    </View>
                  </GlassSurface>
                </TouchableOpacity>
              </Animated.View>
            ) : null}

            <Animated.View style={itemStyle(item2Anim, 20)}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => handleSelect(onAddCategory)}
                style={styles.menuRowShadow}
              >
                <GlassSurface
                  blurTarget={blurTarget}
                  intensity={50}
                  tintColor={theme.colors.menuSurface}
                  style={styles.menuRow}
                >
                  <Text style={styles.menuLabel}>Add Category</Text>
                  <View style={styles.menuIconCircle}>
                    <Ionicons
                      name="pricetag-outline"
                      size={18}
                      color={theme.colors.primary}
                    />
                  </View>
                </GlassSurface>
              </TouchableOpacity>
            </Animated.View>

            <Animated.View style={itemStyle(item1Anim, 14)}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => handleSelect(onAddProduct)}
                style={styles.menuRowShadow}
              >
                <GlassSurface
                  blurTarget={blurTarget}
                  intensity={50}
                  tintColor={theme.colors.menuSurface}
                  style={styles.menuRow}
                >
                  <Text style={styles.menuLabel}>Add Product</Text>
                  <View style={[styles.menuIconCircle, styles.menuIconPrimary]}>
                    <Ionicons
                      name="cube-outline"
                      size={18}
                      color={theme.colors.textInverse}
                    />
                  </View>
                </GlassSurface>
              </TouchableOpacity>
            </Animated.View>
          </View>
        ) : null}

        {/* Single persistent FAB - never unmounted, starts rotating on frame 0 */}
        <TouchableOpacity
          style={styles.fab}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={
            rendered ? 'Close add menu' : 'Add product or category'
          }
          onPress={toggleMenu}
        >
          <Animated.View style={{ transform: [{ rotate }] }}>
            <Ionicons name="add" size={26} color={theme.colors.textInverse} />
          </Animated.View>
        </TouchableOpacity>
      </View>
    </>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    backdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 40,
      // Explicitly NO elevation on Android to prevent shadow-box artifacts
    },
    anchor: {
      position: 'absolute',
      right: 20,
      alignItems: 'flex-end',
      zIndex: 50,
    },
    menuList: {
      alignItems: 'flex-end',
      gap: 10,
      marginBottom: 12,
    },
    menuRowShadow: {
      borderRadius: theme.borderRadius.pill,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: theme.colors.shadowOpacity * 0.85,
          shadowRadius: 16,
        },
        android: {
          elevation: 6,
        },
      }),
    },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderWidth: 1,
      borderColor: theme.colors.menuBorder,
      borderTopColor: theme.colors.dockTopBorder,
      borderRadius: theme.borderRadius.pill,
      paddingLeft: 16,
      paddingRight: 6,
      paddingVertical: 6,
    },
    menuLabel: {
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
      letterSpacing: -0.1,
    },
    menuIconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.primaryMuted,
      borderWidth: 1,
      borderColor: theme.colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuIconPrimary: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    fab: {
      width: 54,
      height: 54,
      borderRadius: 27,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.fabBorder,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: theme.colors.shadowOpacity * 0.9,
          shadowRadius: 16,
        },
        android: {
          elevation: 10,
        },
      }),
    },
  });

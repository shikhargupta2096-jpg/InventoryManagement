import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { useInventory } from '../context/InventoryContext';
import {
  getCategoryIcon,
  getColorTempMeta,
  getReorderProgress,
  getStockStatus,
  hexToRgba,
} from '../utils/constants';
import AnimatedProgressBar from './AnimatedProgressBar';

export default function ProductGridCard({
  item,
  onPress,
  onAdjustStock,
  onPressStock,
}) {
  const { theme } = useTheme();
  const { formatMoney } = useSettings();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { categories } = useInventory();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [item.imageUrl]);

  const showPhoto = Boolean(item.imageUrl) && !imgError;
  const status = getStockStatus(item.stock, item.minStock);
  const iconName = getCategoryIcon(item.category, categories);
  const tempMeta = getColorTempMeta(item.colorTemp);
  const { percent: stockPercent } = getReorderProgress(item.stock, item.minStock);
  const glowHex = tempMeta ? tempMeta.glowColor || tempMeta.color : null;

  const stockColor =
    status === 'out'
      ? theme.colors.danger
      : status === 'low'
      ? theme.colors.warning
      : theme.colors.text;

  const barColor =
    status === 'out'
      ? theme.colors.danger
      : status === 'low'
      ? theme.colors.warning
      : theme.colors.success;

  const handleStep = (delta) => {
    Haptics.selectionAsync().catch(() => {});
    onAdjustStock?.(item.id, delta);
  };

  return (
    <Pressable
      onPress={() => onPress?.(item)}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
        status === 'out' && styles.cardOut,
      ]}
    >
      {/* Showroom photo / icon banner with subtle Kelvin glow */}
      <View
        style={[
          styles.banner,
          status === 'out' && !showPhoto && styles.bannerOut,
        ]}
      >
        {showPhoto ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setImgError(true)}
            accessibilityLabel={`${item.name} photo`}
          />
        ) : (
          <>
            {glowHex ? (
              <LinearGradient
                pointerEvents="none"
                colors={[
                  hexToRgba(glowHex, 0),
                  hexToRgba(glowHex, theme.isDark ? 0.24 : 0.2),
                ]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <Ionicons
              name={iconName}
              size={28}
              color={
                status === 'out'
                  ? theme.colors.danger
                  : theme.colors.textSecondary
              }
            />
          </>
        )}
        {glowHex ? (
          <View
            pointerEvents="none"
            style={[
              styles.kelvinBottomBar,
              { backgroundColor: glowHex },
            ]}
          />
        ) : null}
        {status !== 'in' ? (
          <View
            style={[
              styles.statusCorner,
              showPhoto && styles.statusCornerOnPhoto,
            ]}
          >
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor:
                    status === 'out'
                      ? theme.colors.danger
                      : theme.colors.warning,
                },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                {
                  color:
                    status === 'out'
                      ? theme.colors.danger
                      : theme.colors.warning,
                },
              ]}
            >
              {status === 'out' ? 'Out' : 'Low'}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Body */}
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {item.name}
        </Text>

        <Text style={[styles.price, theme.tabular]}>
          {formatMoney(item.price)}
        </Text>

        <View style={styles.specLine}>
          {item.wattage ? (
            <Text style={[styles.specText, theme.tabular]}>{item.wattage}</Text>
          ) : null}
          {item.wattage && tempMeta ? (
            <Text style={styles.dotSep}>·</Text>
          ) : null}
          {tempMeta ? (
            <View style={styles.tempInline}>
              <View
                style={[styles.tempDot, { backgroundColor: tempMeta.color }]}
              />
              <Text style={[styles.specText, theme.tabular]}>
                {tempMeta.label}
              </Text>
            </View>
          ) : null}
          {!item.wattage && !tempMeta && item.finish ? (
            <Text style={styles.specText} numberOfLines={1}>
              {item.finish}
            </Text>
          ) : null}
        </View>

        {/* Mini reorder progress bar */}
        <View style={styles.reorderMeta}>
          <Text style={styles.minLabel}>min {item.minStock}</Text>
          <AnimatedProgressBar
            percent={stockPercent}
            color={barColor}
            trackStyle={styles.reorderTrack}
            fillStyle={styles.reorderFill}
            duration={340}
          >
            <View style={styles.reorderTick} />
          </AnimatedProgressBar>
        </View>

        {/* Bottom inline stepper */}
        <View style={styles.stepper}>
          <TouchableOpacity
            onPress={() => handleStep(-1)}
            disabled={(Number(item.stock) || 0) <= 0}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 2 }}
            style={[
              styles.stepBtn,
              (Number(item.stock) || 0) <= 0 && styles.stepBtnDisabled,
            ]}
          >
            <Ionicons
              name="remove"
              size={14}
              color={
                (Number(item.stock) || 0) <= 0
                  ? theme.colors.textTertiary
                  : theme.colors.text
              }
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onPressStock?.(item);
            }}
            style={styles.qtyTouch}
          >
            <Text style={[styles.stockQty, theme.tabular, { color: stockColor }]}>
              {item.stock}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleStep(1)}
            hitSlop={{ top: 6, bottom: 6, left: 2, right: 4 }}
            style={styles.stepBtn}
          >
            <Ionicons name="add" size={14} color={theme.colors.text} />
          </TouchableOpacity>
        </View>
      </View>
    </Pressable>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    card: {
      flex: 1,
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      overflow: 'hidden',
      marginBottom: 10,
    },
    cardPressed: {
      backgroundColor: theme.colors.surfacePressed,
      borderColor: theme.colors.borderStrong,
    },
    cardOut: {
      borderColor: theme.colors.dangerBorder,
    },
    banner: {
      height: 78,
      backgroundColor: theme.colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    bannerOut: {
      backgroundColor: theme.colors.dangerMuted,
    },
    kelvinBottomBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 2.5,
    },
    statusCorner: {
      position: 'absolute',
      top: 8,
      left: 9,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    statusCornerOnPhoto: {
      backgroundColor: theme.colors.surface,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.borderRadius.pill,
      borderWidth: 0.5,
      borderColor: theme.colors.borderStrong,
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    statusText: {
      fontSize: 10.5,
      fontFamily: theme.fonts.semibold,
    },
    body: {
      padding: 10,
      flex: 1,
      justifyContent: 'space-between',
    },
    name: {
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
      lineHeight: 17.5,
      letterSpacing: -0.2,
      minHeight: 35,
      marginBottom: 4,
    },
    price: {
      color: theme.colors.textSecondary,
      fontSize: 13,
      fontFamily: theme.fonts.bold,
      marginBottom: 6,
    },
    specLine: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
      minHeight: 16,
    },
    dotSep: {
      color: theme.colors.textTertiary,
      marginHorizontal: 5,
      fontSize: 11,
    },
    reorderMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 7,
    },
    minLabel: {
      color: theme.colors.textTertiary,
      fontSize: 9.5,
      fontFamily: theme.fonts.medium,
    },
    reorderTrack: {
      flex: 1,
      height: 3,
      borderRadius: 2,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 0.5,
      borderColor: theme.colors.border,
      overflow: 'hidden',
      position: 'relative',
    },
    reorderFill: {
      borderRadius: 2,
    },
    reorderTick: {
      position: 'absolute',
      left: '50%',
      top: 0,
      bottom: 0,
      width: 1,
      backgroundColor: theme.isDark
        ? 'rgba(255, 255, 255, 0.22)'
        : 'rgba(28, 25, 23, 0.2)',
    },
    tempInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    tempDot: {
      width: 5.5,
      height: 5.5,
      borderRadius: 3,
      borderWidth: 0.5,
      borderColor: theme.colors.tempDotBorder,
    },
    specText: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 3,
      paddingVertical: 2,
    },
    stepBtn: {
      width: 28,
      height: 26,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.borderRadius.s,
    },
    stepBtnDisabled: {
      opacity: 0.35,
    },
    qtyTouch: {
      flex: 1,
      height: 26,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stockQty: {
      fontSize: 13,
      fontFamily: theme.fonts.bold,
    },
  });

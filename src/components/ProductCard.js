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
import {
  getCategoryIcon,
  getColorTempMeta,
  getReorderProgress,
  getStockStatus,
  hexToRgba,
} from '../utils/constants';
import AnimatedProgressBar from './AnimatedProgressBar';
import { useInventory } from '../context/InventoryContext';

export default function ProductCard({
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

  const handleStep = (delta) => {
    Haptics.selectionAsync().catch(() => {});
    onAdjustStock?.(item.id, delta);
  };

  const handleOpenBulkAdjust = () => {
    Haptics.selectionAsync().catch(() => {});
    onPressStock?.(item);
  };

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

  return (
    <Pressable
      onPress={() => onPress?.(item)}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
        status === 'out' && styles.cardOut,
      ]}
    >
      {/* Left icon tile / real photo with subtle Kelvin glow strip */}
      <View
        style={[
          styles.iconTile,
          status === 'out' && !showPhoto && styles.iconTileOut,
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
                  hexToRgba(glowHex, theme.isDark ? 0.28 : 0.22),
                  hexToRgba(glowHex, 0),
                ]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <Ionicons
              name={iconName}
              size={20}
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
              styles.kelvinStrip,
              { backgroundColor: glowHex },
            ]}
          />
        ) : null}
      </View>

      {/* Center metadata — calm typographic hierarchy (no chip clutter) */}
      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={2}>
          {item.name}
        </Text>

        <View style={styles.metaRow}>
          <Text style={[styles.price, theme.tabular]}>
            {formatMoney(item.price)}
          </Text>
          <Text style={styles.dotSep}>·</Text>
          <Text style={[styles.sku, theme.tabular]} numberOfLines={1}>
            {item.sku}
          </Text>
          {status !== 'in' ? (
            <>
              <Text style={styles.dotSep}>·</Text>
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
            </>
          ) : null}
        </View>

        {/* Single calm lighting spec line (zero boxed chips) */}
        {item.finish || item.wattage || tempMeta ? (
          <View style={styles.specLine}>
            {item.finish ? (
              <Text style={styles.specText} numberOfLines={1}>
                {item.finish}
              </Text>
            ) : null}

            {item.finish && item.wattage ? (
              <Text style={styles.dotSep}>·</Text>
            ) : null}

            {item.wattage ? (
              <Text style={[styles.specText, theme.tabular]}>{item.wattage}</Text>
            ) : null}

            {(item.finish || item.wattage) && tempMeta ? (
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
          </View>
        ) : null}
      </View>

      {/* Right inline stock stepper (number itself opens bulk stock input) */}
      <View style={styles.stepperColumn}>
        <View style={styles.stepper}>
          <TouchableOpacity
            onPress={() => handleStep(-1)}
            disabled={(Number(item.stock) || 0) <= 0}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 2 }}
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
            onPress={handleOpenBulkAdjust}
            disabled={!onPressStock}
            hitSlop={{ top: 8, bottom: 8, left: 2, right: 2 }}
            style={styles.qtyTouch}
            accessibilityRole="button"
            accessibilityLabel={`Stock ${item.stock}. Tap to bulk adjust.`}
          >
            <Text style={[styles.stockQty, theme.tabular, { color: stockColor }]}>
              {item.stock}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleStep(1)}
            hitSlop={{ top: 8, bottom: 8, left: 2, right: 6 }}
            style={styles.stepBtn}
          >
            <Ionicons name="add" size={14} color={theme.colors.text} />
          </TouchableOpacity>
        </View>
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
    </Pressable>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: 12,
      marginBottom: 10,
      gap: 11,
    },
    cardPressed: {
      backgroundColor: theme.colors.surfacePressed,
      borderColor: theme.colors.borderStrong,
    },
    cardOut: {
      borderColor: theme.colors.dangerBorder,
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      position: 'relative',
    },
    kelvinStrip: {
      position: 'absolute',
      left: 0,
      top: 0,
      bottom: 0,
      width: 3,
    },
    iconTileOut: {
      backgroundColor: theme.colors.dangerMuted,
      borderColor: theme.colors.dangerBorder,
    },
    content: {
      flex: 1,
      minWidth: 0,
    },
    name: {
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.semibold,
      lineHeight: 19,
      letterSpacing: -0.2,
      marginBottom: 4,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      marginBottom: 3,
    },
    sku: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
      letterSpacing: 0.15,
    },
    dotSep: {
      color: theme.colors.textTertiary,
      marginHorizontal: 5,
      fontSize: 11.5,
    },
    price: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
    },
    statusText: {
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
    },
    specLine: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
    },
    tempInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    tempDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      borderWidth: 0.5,
      borderColor: theme.colors.tempDotBorder,
    },
    specText: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
    },
    stepperColumn: {
      alignItems: 'center',
      gap: 4,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 2,
      paddingVertical: 2,
    },
    stepBtn: {
      width: 24,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.borderRadius.s,
    },
    stepBtnDisabled: {
      opacity: 0.35,
    },
    qtyTouch: {
      minWidth: 28,
      paddingHorizontal: 2,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stockQty: {
      textAlign: 'center',
      fontSize: 13,
      fontFamily: theme.fonts.bold,
    },
    minLabel: {
      color: theme.colors.textTertiary,
      fontSize: 10,
      fontWeight: '500',
    },
    reorderTrack: {
      width: 68,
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
  });

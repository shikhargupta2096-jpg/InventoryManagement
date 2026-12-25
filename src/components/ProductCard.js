import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import {
  formatCurrency,
  getCategoryIcon,
  getColorTempMeta,
  getStockStatus,
} from '../utils/constants';
import StatusPill from './StatusPill';
import { useInventory } from '../context/InventoryContext';

export default function ProductCard({
  item,
  onPress,
  onAdjustStock,
  onPressStock,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { categories } = useInventory();

  const status = getStockStatus(item.stock, item.minStock);
  const iconName = getCategoryIcon(item.category, categories);
  const tempMeta = getColorTempMeta(item.colorTemp);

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

  return (
    <Pressable
      onPress={() => onPress?.(item)}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
        status === 'out' && styles.cardOut,
      ]}
    >
      {/* Left icon tile */}
      <View
        style={[
          styles.iconTile,
          status === 'out' && styles.iconTileOut,
          status === 'low' && styles.iconTileLow,
        ]}
      >
        <Ionicons
          name={iconName}
          size={20}
          color={
            status === 'out'
              ? theme.colors.danger
              : status === 'low'
              ? theme.colors.primary
              : theme.colors.textSecondary
          }
        />
      </View>

      {/* Center metadata — full width title with up to 2 lines */}
      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={2}>
          {item.name}
        </Text>

        <View style={styles.metaRow}>
          <StatusPill status={status} compact />
          <Text style={styles.dotSep}>·</Text>
          <Text style={[styles.sku, theme.tabular]} numberOfLines={1}>
            {item.sku}
          </Text>
          <Text style={styles.dotSep}>·</Text>
          <Text style={[styles.price, theme.tabular]}>
            {formatCurrency(item.price)}
          </Text>
        </View>

        {/* Lighting spec pills */}
        {item.wattage || tempMeta || item.finish ? (
          <View style={styles.specRow}>
            {item.wattage ? (
              <View style={styles.specChip}>
                <Text style={styles.specText}>{item.wattage}</Text>
              </View>
            ) : null}

            {tempMeta ? (
              <View style={styles.specChip}>
                <View
                  style={[styles.tempDot, { backgroundColor: tempMeta.color }]}
                />
                <Text style={styles.specText}>{tempMeta.label}</Text>
              </View>
            ) : null}

            {item.finish ? (
              <View style={styles.specChip}>
                <Text style={styles.specText} numberOfLines={1}>
                  {item.finish}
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
      </View>
    </Pressable>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.border,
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
      width: 42,
      height: 42,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconTileLow: {
      backgroundColor: theme.colors.primaryMuted,
      borderColor: theme.colors.primaryBorder,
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
      rowGap: 3,
      marginBottom: 6,
    },
    sku: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontWeight: '500',
      letterSpacing: 0.25,
    },
    dotSep: {
      color: theme.colors.textTertiary,
      marginHorizontal: 4,
      fontSize: 11,
    },
    price: {
      color: theme.colors.textSecondary,
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
    },
    specRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 5,
    },
    specChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: theme.borderRadius.xs,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    tempDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      borderWidth: 0.5,
      borderColor: theme.colors.tempDotBorder,
    },
    specText: {
      color: theme.colors.textSecondary,
      fontSize: 10,
      fontWeight: '500',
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
  });

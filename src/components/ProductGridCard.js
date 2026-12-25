import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useInventory } from '../context/InventoryContext';
import {
  formatCurrency,
  getCategoryIcon,
  getColorTempMeta,
  getStockStatus,
} from '../utils/constants';
import StatusPill from './StatusPill';

export default function ProductGridCard({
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

  const stockColor =
    status === 'out'
      ? theme.colors.danger
      : status === 'low'
      ? theme.colors.warning
      : theme.colors.text;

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
      {/* Showroom icon banner */}
      <View
        style={[
          styles.banner,
          status === 'low' && styles.bannerLow,
          status === 'out' && styles.bannerOut,
        ]}
      >
        <View style={styles.statusCorner}>
          <StatusPill status={status} compact />
        </View>
        <Ionicons
          name={iconName}
          size={28}
          color={
            status === 'out'
              ? theme.colors.danger
              : status === 'low'
              ? theme.colors.primary
              : theme.colors.textSecondary
          }
        />
      </View>

      {/* Body */}
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {item.name}
        </Text>

        <Text style={[styles.price, theme.tabular]}>
          {formatCurrency(item.price)}
        </Text>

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
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.border,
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
    bannerLow: {
      backgroundColor: theme.colors.primaryMuted,
    },
    bannerOut: {
      backgroundColor: theme.colors.dangerMuted,
    },
    statusCorner: {
      position: 'absolute',
      top: 7,
      left: 7,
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
    specRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 4,
      marginBottom: 9,
      minHeight: 19,
    },
    specChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 5,
      paddingVertical: 2,
      borderRadius: theme.borderRadius.xs,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    tempDot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      borderWidth: 0.5,
      borderColor: theme.colors.tempDotBorder,
    },
    specText: {
      color: theme.colors.textSecondary,
      fontSize: 10,
      fontFamily: theme.fonts.medium,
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

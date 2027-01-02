import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { getStockStatus } from '../utils/constants';
import { MOVEMENT_REASONS } from '../utils/stockMovements';
import SlidingSegmentedControl from './SlidingSegmentedControl';
import { useOverlayBlurTarget } from '../context/OverlayHostContext';
import PortalOverlay from './PortalOverlay';
import GlassSurface from './GlassSurface';

const MODE_SEGMENTS = [
  { key: 'add', label: '+ Add' },
  { key: 'remove', label: '− Remove' },
  { key: 'set', label: 'Set' },
];

const QUICK_AMOUNTS = [5, 10, 25, 50, 100];

export default function StockAdjustModal({ product, onClose, onConfirm }) {
  const { theme } = useTheme();
  const blurTarget = useOverlayBlurTarget();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [mode, setMode] = useState('add');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const currentStock = Number(product?.stock) || 0;

  useEffect(() => {
    if (product) {
      setMode('add');
      setValue('');
      setReason('');
      setNote('');
      setSaving(false);
    }
  }, [product]);

  const parsed = value.trim() === '' ? null : parseInt(value, 10);
  const validNum = parsed !== null && !Number.isNaN(parsed) && parsed >= 0;

  const computedStock = useMemo(() => {
    if (!validNum) return currentStock;
    if (mode === 'add') return currentStock + parsed;
    if (mode === 'remove') return Math.max(0, currentStock - parsed);
    return parsed;
  }, [mode, parsed, validNum, currentStock]);

  const nextStatus = getStockStatus(computedStock, product?.minStock);
  const hasChange = validNum && computedStock !== currentStock;

  const previewColor =
    nextStatus === 'out'
      ? theme.colors.danger
      : nextStatus === 'low'
      ? theme.colors.warning
      : theme.colors.success;

  const handlePreset = (amt) => {
    Haptics.selectionAsync().catch(() => {});
    setValue(String(amt));
  };

  const handleApply = async () => {
    if (!product || !hasChange) return;
    setSaving(true);
    try {
      const movementType =
        mode === 'add'
          ? 'manual_add'
          : mode === 'remove'
          ? 'manual_remove'
          : 'manual_set';
      await onConfirm?.(product.id, computedStock, {
        movementType,
        reason: reason.trim(),
        note: note.trim(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      onClose?.();
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalOverlay visible={Boolean(product)} onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <GlassSurface
          blurTarget={blurTarget}
          intensity={46}
          tintColor={theme.colors.sheetBackdropTint}
          style={StyleSheet.absoluteFill}
        />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={styles.sheetShadow}>
          <GlassSurface
            blurTarget={blurTarget}
            intensity={65}
            tintColor={theme.colors.sheetGlass}
            style={styles.sheet}
          >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerMeta}>
              <Text style={styles.eyebrow}>BULK STOCK UPDATE</Text>
              <Text style={styles.title} numberOfLines={2}>
                {product?.name}
              </Text>
              <Text style={[styles.sku, theme.tabular]}>{product?.sku}</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.closeBtn}
            >
              <Ionicons
                name="close"
                size={20}
                color={theme.colors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          {/* Sliding mode selector */}
          <View style={styles.modeWrap}>
            <SlidingSegmentedControl
              segments={MODE_SEGMENTS}
              selectedKey={mode}
              onSelect={(nextMode) => {
                setMode(nextMode);
                if (nextMode === 'set' && value === '') {
                  setValue(String(currentStock));
                }
              }}
            />
          </View>

          {/* Numeric input */}
          <View style={styles.inputRow}>
            <TextInput
              style={[styles.input, theme.tabular]}
              value={value}
              onChangeText={(text) => setValue(text.replace(/[^0-9]/g, ''))}
              placeholder={
                mode === 'set'
                  ? String(currentStock)
                  : mode === 'add'
                  ? 'Qty received'
                  : 'Qty removed'
              }
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="number-pad"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleApply}
            />
            <Text style={styles.unitLabel}>units</Text>
          </View>

          {/* Quick presets */}
          {mode !== 'set' ? (
            <View style={styles.presetRow}>
              {QUICK_AMOUNTS.map((amt) => {
                const selected = value === String(amt);
                return (
                  <TouchableOpacity
                    key={amt}
                    style={[
                      styles.presetChip,
                      selected && styles.presetChipActive,
                    ]}
                    onPress={() => handlePreset(amt)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        theme.tabular,
                        selected && styles.presetTextActive,
                      ]}
                    >
                      {mode === 'add' ? `+${amt}` : `−${amt}`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          {/* Optional Reason Chips & Note */}
          <Text style={styles.reasonLabel}>REASON (OPTIONAL)</Text>
          <View style={styles.reasonRow}>
            {MOVEMENT_REASONS.map((chip) => {
              const active = reason === chip;
              return (
                <TouchableOpacity
                  key={chip}
                  style={[
                    styles.reasonChip,
                    active && styles.reasonChipActive,
                  ]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setReason((prev) => (prev === chip ? '' : chip));
                  }}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.reasonChipText,
                      active && styles.reasonChipTextActive,
                    ]}
                  >
                    {chip}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput
            style={styles.noteInput}
            value={note}
            onChangeText={setNote}
            placeholder="Optional note (e.g. supplier, box #, showroom wall)"
            placeholderTextColor={theme.colors.textTertiary}
            returnKeyType="done"
            onSubmitEditing={handleApply}
          />

          {/* Live preview */}
          <View style={styles.previewRow}>
            <Text style={styles.previewLabel}>Current</Text>
            <Text style={[styles.previewValue, theme.tabular]}>
              {currentStock}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={14}
              color={theme.colors.textTertiary}
            />
            <Text style={styles.previewLabel}>New</Text>
            <Text
              style={[
                styles.previewNewValue,
                theme.tabular,
                { color: hasChange ? previewColor : theme.colors.text },
              ]}
            >
              {computedStock}
            </Text>
          </View>

          {/* Primary confirm CTA */}
          <TouchableOpacity
            style={[
              styles.applyBtn,
              (!hasChange || saving) && styles.applyBtnDisabled,
            ]}
            onPress={handleApply}
            disabled={!hasChange || saving}
            activeOpacity={0.82}
          >
            <Text style={styles.applyText}>
              {saving ? 'Updating...' : 'Update Stock'}
            </Text>
          </TouchableOpacity>
          </GlassSurface>
        </View>
      </KeyboardAvoidingView>
    </PortalOverlay>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    sheetShadow: {
      borderRadius: theme.borderRadius.xl,
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 14 },
          shadowOpacity: theme.colors.shadowOpacity,
          shadowRadius: 24,
        },
        android: {
          elevation: 16,
        },
      }),
    },
    sheet: {
      borderRadius: theme.borderRadius.xl,
      borderWidth: 1,
      borderTopWidth: 1.5,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.sheetTopBorder,
      padding: theme.spacing.l,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: theme.spacing.m,
    },
    headerMeta: {
      flex: 1,
    },
    eyebrow: {
      color: theme.colors.textTertiary,
      fontSize: 10,
      fontWeight: '600',
      letterSpacing: 1,
      marginBottom: 4,
    },
    title: {
      color: theme.colors.text,
      fontSize: 17,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.3,
      marginBottom: 2,
    },
    sku: {
      color: theme.colors.textTertiary,
      fontSize: 12,
      fontWeight: '500',
    },
    closeBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeWrap: {
      marginBottom: theme.spacing.m,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.glassInset,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.glassInsetBorder,
      paddingHorizontal: 14,
      marginBottom: 12,
    },
    input: {
      flex: 1,
      color: theme.colors.text,
      fontSize: 22,
      fontFamily: theme.fonts.bold,
      paddingVertical: 12,
    },
    unitLabel: {
      color: theme.colors.textTertiary,
      fontSize: 13,
      fontWeight: '500',
    },
    presetRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 6,
      marginBottom: 14,
    },
    presetChip: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 7,
      borderRadius: theme.borderRadius.s,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    presetChipActive: {
      backgroundColor: theme.colors.primaryMuted,
      borderColor: theme.colors.primaryBorder,
    },
    presetText: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    presetTextActive: {
      color: theme.colors.primary,
    },
    reasonLabel: {
      color: theme.colors.textTertiary,
      fontSize: 10,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.9,
      marginBottom: 6,
    },
    reasonRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 8,
    },
    reasonChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: theme.borderRadius.pill,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    reasonChipActive: {
      backgroundColor: theme.colors.primaryMuted,
      borderColor: theme.colors.primaryBorder,
    },
    reasonChipText: {
      color: theme.colors.textSecondary,
      fontSize: 11.5,
      fontFamily: theme.fonts.medium,
    },
    reasonChipTextActive: {
      color: theme.colors.primary,
      fontFamily: theme.fonts.semibold,
    },
    noteInput: {
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 12,
      paddingVertical: 9,
      color: theme.colors.text,
      fontSize: 12.5,
      fontFamily: theme.fonts.regular,
      marginBottom: 14,
    },
    previewRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: theme.colors.glassInset,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.glassInsetBorder,
      paddingVertical: 10,
      marginBottom: theme.spacing.m,
    },
    previewLabel: {
      color: theme.colors.textTertiary,
      fontSize: 12,
      fontWeight: '500',
    },
    previewValue: {
      color: theme.colors.textSecondary,
      fontSize: 14,
      fontWeight: '600',
    },
    previewNewValue: {
      fontSize: 15,
      fontWeight: '700',
    },
    applyBtn: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      paddingVertical: 14,
      alignItems: 'center',
    },
    applyBtnDisabled: {
      opacity: 0.45,
    },
    applyText: {
      color: theme.colors.textInverse,
      fontSize: 15,
      fontFamily: theme.fonts.bold,
    },
  });

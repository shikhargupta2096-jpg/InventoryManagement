import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { usePurchases } from '../context/PurchasesContext';
import { useToast } from '../context/ToastContext';
import { useOverlayBlurTarget } from '../context/OverlayHostContext';
import PortalOverlay from './PortalOverlay';
import GlassSurface from './GlassSurface';

function formatShortDate(iso) {
  const dt = iso ? new Date(iso) : null;
  if (!dt || Number.isNaN(dt.getTime())) return '';
  try {
    return dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dt.toISOString().slice(0, 10);
  }
}

export default function PurchaseDetailModal({ purchase, onClose }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { formatMoney } = useSettings();
  const { purchases, updatePurchasePaymentStatus, voidPurchase } = usePurchases();
  const { showToast } = useToast();
  const blurTarget = useOverlayBlurTarget();

  const livePurchase = useMemo(() => {
    if (!purchase) return null;
    return purchases.find((p) => p.id === purchase.id) || purchase;
  }, [purchases, purchase]);

  const handleTogglePayment = async (target) => {
    const next = target.paymentStatus === 'Paid' ? 'Pending' : 'Paid';
    try {
      await updatePurchasePaymentStatus(target.id, next);
      showToast({
        message: `${target.purchaseNumber} marked ${next}`,
        tone: 'success',
      });
    } catch (err) {
      Alert.alert('Update failed', err?.message || 'Please try again.');
    }
  };

  const handleVoid = (target) => {
    Alert.alert(
      `Void ${target.purchaseNumber}?`,
      'This keeps the purchase bill in history as Voided, removes the added stock (clamped at 0), and rolls back any cost price changed by this bill.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Void Purchase',
          style: 'destructive',
          onPress: async () => {
            try {
              await voidPurchase(target.id);
              onClose?.();
              showToast({
                message: `Voided ${target.purchaseNumber} & adjusted stock`,
                tone: 'default',
              });
            } catch (err) {
              Alert.alert('Void failed', err?.message || 'Please try again.');
            }
          },
        },
      ]
    );
  };

  return (
    <PortalOverlay visible={Boolean(livePurchase)} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <GlassSurface
          blurTarget={blurTarget}
          intensity={46}
          tintColor={theme.colors.sheetBackdropTint}
          style={StyleSheet.absoluteFill}
        />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        {livePurchase ? (
          <GlassSurface
            blurTarget={blurTarget}
            intensity={65}
            tintColor={theme.colors.sheetGlass}
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderLeft}>
                <Text style={[styles.sheetNum, theme.tabular]}>
                  {livePurchase.purchaseNumber}
                  {livePurchase.supplierBillNumber
                    ? ` · Bill #${livePurchase.supplierBillNumber}`
                    : ''}
                </Text>
                <Text style={styles.sheetTitle}>
                  {livePurchase.supplierName || 'Supplier Purchase'}
                </Text>
                <Text style={styles.sheetSub}>
                  {formatShortDate(livePurchase.purchasedAt)} ·{' '}
                  {livePurchase.paymentMode} ·{' '}
                  {livePurchase.status === 'voided'
                    ? 'Voided'
                    : livePurchase.paymentStatus}
                </Text>
                {livePurchase.supplierGstin ? (
                  <Text style={[styles.sheetMeta, theme.tabular]}>
                    GSTIN: {livePurchase.supplierGstin}
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Close purchase details"
              >
                <Ionicons
                  name="close"
                  size={18}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.sheetScroll}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.sheetItems}>
                {(livePurchase.items || []).map((line, i) => (
                  <View
                    key={line.id || `${line.productId}-${i}`}
                    style={styles.sheetItemRow}
                  >
                    <View style={styles.sheetItemMeta}>
                      <Text style={styles.sheetItemName}>
                        {line.productName}
                      </Text>
                      <Text style={[styles.sheetItemSub, theme.tabular]}>
                        {line.qty} × {formatMoney(line.unitCost)}
                        {line.priceUpdated && line.prevProductPrice !== null
                          ? `  (prev ${formatMoney(line.prevProductPrice)})`
                          : ''}
                      </Text>
                    </View>
                    <Text style={[styles.sheetItemTotal, theme.tabular]}>
                      {formatMoney(line.lineTotal)}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={styles.sheetTotals}>
                <View style={styles.totLine}>
                  <Text style={styles.totLabel}>Subtotal</Text>
                  <Text style={[styles.totVal, theme.tabular]}>
                    {formatMoney(livePurchase.subtotal)}
                  </Text>
                </View>
                {livePurchase.discountAmount > 0 ? (
                  <View style={styles.totLine}>
                    <Text style={styles.totLabel}>Discount</Text>
                    <Text style={[styles.totVal, theme.tabular]}>
                      −{formatMoney(livePurchase.discountAmount)}
                    </Text>
                  </View>
                ) : null}
                {livePurchase.gstEnabled ? (
                  <View style={styles.totLine}>
                    <Text style={styles.totLabel}>
                      Input GST / ITC ({livePurchase.gstRate}%)
                    </Text>
                    <Text
                      style={[
                        styles.totVal,
                        theme.tabular,
                        { color: theme.colors.success },
                      ]}
                    >
                      {formatMoney(
                        (livePurchase.cgstAmount || 0) +
                          (livePurchase.sgstAmount || 0) +
                          (livePurchase.igstAmount || 0)
                      )}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.totDivider} />
                <View style={styles.totLine}>
                  <Text style={styles.grandLabel}>Bill Total</Text>
                  <Text style={[styles.grandVal, theme.tabular]}>
                    {formatMoney(livePurchase.grandTotal)}
                  </Text>
                </View>
              </View>

              {livePurchase.note ? (
                <View style={styles.noteWrap}>
                  <Text style={styles.noteLabel}>NOTE</Text>
                  <Text style={styles.noteText}>{livePurchase.note}</Text>
                </View>
              ) : null}
            </ScrollView>

            {livePurchase.status !== 'voided' ? (
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => handleTogglePayment(livePurchase)}
                >
                  <Text style={styles.secondaryText}>
                    {livePurchase.paymentStatus === 'Paid'
                      ? 'Mark Pending'
                      : 'Mark Paid'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.voidBtn}
                  onPress={() => handleVoid(livePurchase)}
                >
                  <Text style={styles.voidBtnText}>Void Purchase</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </GlassSurface>
        ) : null}
      </View>
    </PortalOverlay>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    modalOverlay: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    sheet: {
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderTopWidth: 1.5,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.sheetTopBorder,
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.m,
      maxHeight: '85%',
    },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 14,
      gap: 10,
    },
    sheetHeaderLeft: {
      flex: 1,
      minWidth: 0,
    },
    sheetNum: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.4,
    },
    sheetTitle: {
      color: theme.colors.text,
      fontSize: 19,
      fontFamily: theme.fonts.bold,
      marginTop: 2,
    },
    sheetSub: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontFamily: theme.fonts.regular,
      marginTop: 2,
    },
    sheetMeta: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginTop: 2,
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
    sheetScroll: {
      marginBottom: 14,
    },
    sheetItems: {
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: theme.colors.border,
      paddingVertical: 8,
      gap: 8,
      marginBottom: 12,
    },
    sheetItemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
    },
    sheetItemMeta: {
      flex: 1,
    },
    sheetItemName: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    sheetItemSub: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
    },
    sheetItemTotal: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.bold,
    },
    sheetTotals: {
      gap: 5,
    },
    totLine: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    totLabel: {
      color: theme.colors.textSecondary,
      fontSize: 12.5,
      fontFamily: theme.fonts.regular,
    },
    totVal: {
      color: theme.colors.text,
      fontSize: 12.5,
      fontFamily: theme.fonts.semibold,
    },
    totDivider: {
      height: 1,
      backgroundColor: theme.colors.border,
      marginVertical: 4,
    },
    grandLabel: {
      color: theme.colors.text,
      fontSize: 15,
      fontFamily: theme.fonts.bold,
    },
    grandVal: {
      color: theme.colors.text,
      fontSize: 16,
      fontFamily: theme.fonts.bold,
    },
    noteWrap: {
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
    },
    noteLabel: {
      color: theme.colors.textTertiary,
      fontSize: 10,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.9,
      marginBottom: 3,
    },
    noteText: {
      color: theme.colors.textSecondary,
      fontSize: 12.5,
      fontFamily: theme.fonts.regular,
      lineHeight: 18,
    },
    actionRow: {
      flexDirection: 'row',
      gap: 8,
    },
    secondaryBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    secondaryText: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    voidBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.dangerMuted,
      borderWidth: 1,
      borderColor: theme.colors.dangerBorder,
    },
    voidBtnText: {
      color: theme.colors.danger,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
  });

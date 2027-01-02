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
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { useSales } from '../context/SalesContext';
import { useToast } from '../context/ToastContext';
import { exportInvoicePdf } from '../utils/invoicePdf';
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

export default function SaleDetailModal({ sale, onClose }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { currency, businessProfile, formatMoney } = useSettings();
  const { sales, updatePaymentStatus, voidSale } = useSales();
  const { showToast } = useToast();
  const blurTarget = useOverlayBlurTarget();

  const liveSale = useMemo(() => {
    if (!sale) return null;
    return sales.find((s) => s.id === sale.id) || sale;
  }, [sales, sale]);

  const handleSharePdf = async (target) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await exportInvoicePdf({ sale: target, currency, businessProfile });
    } catch (err) {
      showToast({
        message: err?.message || 'Could not share invoice PDF.',
        tone: 'danger',
      });
    }
  };

  const handleTogglePayment = async (target) => {
    const next = target.paymentStatus === 'Paid' ? 'Pending' : 'Paid';
    try {
      await updatePaymentStatus(target.id, next);
      showToast({
        message: `${target.invoiceNumber} marked ${next}`,
        tone: 'success',
      });
    } catch (err) {
      Alert.alert('Update failed', err?.message || 'Please try again.');
    }
  };

  const handleVoid = (target) => {
    Alert.alert(
      `Void ${target.invoiceNumber}?`,
      'This keeps the invoice in history as Voided and restores the deducted stock back into your inventory.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Void & Restore Stock',
          style: 'destructive',
          onPress: async () => {
            try {
              await voidSale(target.id);
              onClose?.();
              showToast({
                message: `Voided ${target.invoiceNumber} & restored stock`,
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
    <PortalOverlay visible={Boolean(liveSale)} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <GlassSurface
          blurTarget={blurTarget}
          intensity={46}
          tintColor={theme.colors.sheetBackdropTint}
          style={StyleSheet.absoluteFill}
        />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        {liveSale ? (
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
                <Text style={[styles.sheetInv, theme.tabular]}>
                  {liveSale.invoiceNumber}
                </Text>
                <Text style={styles.sheetCust}>
                  {liveSale.customerName || 'Walk-in Customer'}
                </Text>
                <Text style={styles.sheetSub}>
                  {formatShortDate(liveSale.soldAt)} · {liveSale.paymentMode} ·{' '}
                  {liveSale.status === 'voided'
                    ? 'Voided'
                    : liveSale.paymentStatus}
                </Text>
                {liveSale.customerPhone ? (
                  <Text style={[styles.sheetMetaLine, theme.tabular]}>
                    {liveSale.customerPhone}
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Close invoice details"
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
                {(liveSale.items || []).map((line, i) => (
                  <View
                    key={line.id || `${line.productId}-${i}`}
                    style={styles.sheetItemRow}
                  >
                    <View style={styles.sheetItemMeta}>
                      <Text style={styles.sheetItemName}>
                        {line.productName}
                      </Text>
                      <Text style={[styles.sheetItemSub, theme.tabular]}>
                        {line.qty} × {formatMoney(line.soldPrice)}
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
                    {formatMoney(liveSale.subtotal)}
                  </Text>
                </View>
                {liveSale.discountAmount > 0 ? (
                  <View style={styles.totLine}>
                    <Text style={styles.totLabel}>Discount</Text>
                    <Text style={[styles.totVal, theme.tabular]}>
                      −{formatMoney(liveSale.discountAmount)}
                    </Text>
                  </View>
                ) : null}
                {liveSale.gstEnabled ? (
                  <View style={styles.totLine}>
                    <Text style={styles.totLabel}>
                      GST ({liveSale.gstRate}%)
                    </Text>
                    <Text style={[styles.totVal, theme.tabular]}>
                      {formatMoney(
                        (liveSale.cgstAmount || 0) +
                          (liveSale.sgstAmount || 0) +
                          (liveSale.igstAmount || 0)
                      )}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.totDivider} />
                <View style={styles.totLine}>
                  <Text style={styles.grandLabel}>Grand Total</Text>
                  <Text style={[styles.grandVal, theme.tabular]}>
                    {formatMoney(liveSale.grandTotal)}
                  </Text>
                </View>
                {liveSale.status !== 'voided' ? (
                  <View style={styles.totLine}>
                    <Text style={styles.totLabel}>Profit (excl. GST)</Text>
                    <Text
                      style={[
                        styles.totVal,
                        theme.tabular,
                        { color: theme.colors.success },
                      ]}
                    >
                      {formatMoney(liveSale.profit)}
                    </Text>
                  </View>
                ) : null}
              </View>

              {liveSale.note ? (
                <View style={styles.noteWrap}>
                  <Text style={styles.noteLabel}>NOTE</Text>
                  <Text style={styles.noteText}>{liveSale.note}</Text>
                </View>
              ) : null}
            </ScrollView>

            <TouchableOpacity
              style={styles.shareBtn}
              onPress={() => handleSharePdf(liveSale)}
              activeOpacity={0.85}
            >
              <Ionicons
                name="document-text-outline"
                size={17}
                color={theme.colors.textInverse}
              />
              <Text style={styles.shareBtnText}>Share Invoice PDF</Text>
            </TouchableOpacity>

            {liveSale.status !== 'voided' ? (
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => handleTogglePayment(liveSale)}
                >
                  <Text style={styles.secondaryText}>
                    {liveSale.paymentStatus === 'Paid'
                      ? 'Mark Pending'
                      : 'Mark Paid'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.voidBtn}
                  onPress={() => handleVoid(liveSale)}
                >
                  <Text style={styles.voidBtnText}>Void Sale</Text>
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
    sheetInv: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.4,
    },
    sheetCust: {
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
    sheetMetaLine: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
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
    shareBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      paddingVertical: 13,
      marginBottom: 9,
    },
    shareBtnText: {
      color: theme.colors.textInverse,
      fontSize: 14,
      fontFamily: theme.fonts.bold,
    },
    actionRow: {
      flexDirection: 'row',
      gap: 8,
    },
    secondaryBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 11,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    secondaryText: {
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
    },
    voidBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 11,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.dangerMuted,
      borderWidth: 1,
      borderColor: theme.colors.dangerBorder,
    },
    voidBtnText: {
      color: theme.colors.danger,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
    },
  });

import React, { useLayoutEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { usePurchases } from '../context/PurchasesContext';
import { isSameMonth, round2 } from '../utils/salesMath';
import {
  formatMonthLabel,
  matchesPurchaseQuery,
  shiftMonth,
} from '../utils/stockMovements';
import SlidingSegmentedControl from '../components/SlidingSegmentedControl';
import EmptyState from '../components/EmptyState';
import PurchaseDetailModal from '../components/PurchaseDetailModal';

const FILTER_SEGMENTS = [
  { key: 'all', label: 'All' },
  { key: 'paid', label: 'Paid' },
  { key: 'pending', label: 'Pending' },
  { key: 'voided', label: 'Voided' },
];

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

export default function PurchaseHistoryScreen({ navigation }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { formatMoney } = useSettings();
  const { purchases, loading, refreshPurchases } = usePurchases();

  const [filter, setFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [allTime, setAllTime] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedPurchase, setSelectedPurchase] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Purchase History',
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
        >
          <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      ),
      headerRight: () => (
        <TouchableOpacity
          onPress={() => navigation.navigate('RecordPurchase')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Record new purchase"
        >
          <Ionicons name="add" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, styles.headerBtn, theme.colors.textSecondary, theme.colors.primary]);

  const periodPurchases = useMemo(() => {
    if (allTime) return purchases;
    return purchases.filter((p) => isSameMonth(p.purchasedAt, selectedMonth));
  }, [purchases, allTime, selectedMonth]);

  const summary = useMemo(() => {
    let spend = 0;
    let itc = 0;
    let pendingAmount = 0;
    let count = 0;

    for (const p of periodPurchases) {
      if (p.status === 'voided') continue;
      count += 1;
      spend = round2(spend + (Number(p.grandTotal) || 0));
      if (p.gstEnabled) {
        itc = round2(
          itc +
            (Number(p.cgstAmount) || 0) +
            (Number(p.sgstAmount) || 0) +
            (Number(p.igstAmount) || 0)
        );
      }
      if (p.paymentStatus === 'Pending') {
        pendingAmount = round2(pendingAmount + (Number(p.grandTotal) || 0));
      }
    }

    return { spend, itc, pendingAmount, count };
  }, [periodPurchases]);

  const filteredPurchases = useMemo(() => {
    return periodPurchases.filter((p) => {
      if (filter === 'voided' && p.status !== 'voided') return false;
      if (
        filter === 'paid' &&
        (p.status === 'voided' || p.paymentStatus !== 'Paid')
      ) {
        return false;
      }
      if (
        filter === 'pending' &&
        (p.status === 'voided' || p.paymentStatus !== 'Pending')
      ) {
        return false;
      }
      return matchesPurchaseQuery(p, searchQuery);
    });
  }, [periodPurchases, filter, searchQuery]);

  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return (
      selectedMonth.getFullYear() === now.getFullYear() &&
      selectedMonth.getMonth() === now.getMonth()
    );
  }, [selectedMonth]);

  const handleShiftMonth = (delta) => {
    Haptics.selectionAsync().catch(() => {});
    setAllTime(false);
    setSelectedMonth((prev) => shiftMonth(prev, delta));
  };

  return (
    <View style={styles.root}>
      <FlatList
        data={filteredPurchases}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refreshPurchases}
            tintColor={theme.colors.primary}
          />
        }
        ListHeaderComponent={
          <>
            <View style={styles.searchBox}>
              <Ionicons
                name="search-outline"
                size={16}
                color={theme.colors.textTertiary}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Search supplier, bill #, GSTIN, SKU..."
                placeholderTextColor={theme.colors.textTertiary}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCorrect={false}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons
                    name="close-circle"
                    size={16}
                    color={theme.colors.textTertiary}
                  />
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={styles.periodRow}>
              <View style={styles.monthStepper}>
                <TouchableOpacity
                  onPress={() => handleShiftMonth(-1)}
                  style={styles.monthBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                >
                  <Ionicons
                    name="chevron-back"
                    size={16}
                    color={theme.colors.text}
                  />
                </TouchableOpacity>
                <Text
                  style={[
                    styles.monthLabel,
                    allTime && styles.monthLabelMuted,
                  ]}
                >
                  {formatMonthLabel(selectedMonth)}
                </Text>
                <TouchableOpacity
                  onPress={() => handleShiftMonth(1)}
                  disabled={isCurrentMonth && !allTime}
                  style={[
                    styles.monthBtn,
                    isCurrentMonth && !allTime && styles.monthBtnDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                >
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={
                      isCurrentMonth && !allTime
                        ? theme.colors.textTertiary
                        : theme.colors.text
                    }
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setAllTime((prev) => !prev);
                }}
                style={[styles.allTimePill, allTime && styles.allTimePillActive]}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.allTimeText,
                    allTime && styles.allTimeTextActive,
                  ]}
                >
                  All Time
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryEyebrow}>
                {allTime
                  ? 'ALL TIME'
                  : formatMonthLabel(selectedMonth).toUpperCase()}
              </Text>
              <View style={styles.summaryGrid}>
                <View style={styles.sumCell}>
                  <Text style={styles.sumLabel}>Total Purchases</Text>
                  <Text style={[styles.sumValue, theme.tabular]}>
                    {formatMoney(summary.spend)}
                  </Text>
                </View>
                <View style={styles.sumSep} />
                <View style={styles.sumCell}>
                  <Text style={styles.sumLabel}>Input GST (ITC)</Text>
                  <Text
                    style={[
                      styles.sumValue,
                      theme.tabular,
                      { color: theme.colors.success },
                    ]}
                  >
                    {formatMoney(summary.itc)}
                  </Text>
                </View>
              </View>
              <View style={styles.summaryFooter}>
                <Text style={[styles.sumMeta, theme.tabular]}>
                  {summary.count} {summary.count === 1 ? 'bill' : 'bills'}
                </Text>
                {summary.pendingAmount > 0 ? (
                  <Text style={[styles.pendingMeta, theme.tabular]}>
                    {formatMoney(summary.pendingAmount)} payable
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.segmentWrap}>
              <SlidingSegmentedControl
                segments={FILTER_SEGMENTS}
                selectedKey={filter}
                onSelect={setFilter}
              />
            </View>
          </>
        }
        renderItem={({ item }) => {
          const isVoided = item.status === 'voided';
          const isPending = !isVoided && item.paymentStatus === 'Pending';
          const itemCount = (item.items || []).reduce(
            (sum, l) => sum + (Number(l.qty) || 0),
            0
          );
          const gstTotal = item.gstEnabled
            ? (item.cgstAmount || 0) +
              (item.sgstAmount || 0) +
              (item.igstAmount || 0)
            : 0;

          return (
            <TouchableOpacity
              style={[styles.billCard, isVoided && styles.billCardVoided]}
              activeOpacity={0.75}
              onPress={() => setSelectedPurchase(item)}
            >
              <View style={styles.billLeft}>
                <Text style={styles.billTitle} numberOfLines={1}>
                  {item.supplierName || 'Supplier Purchase'}
                </Text>
                <Text style={[styles.billMeta, theme.tabular]}>
                  {item.purchaseNumber}
                  {item.supplierBillNumber ? ` (#${item.supplierBillNumber})` : ''}{' '}
                  · {formatShortDate(item.purchasedAt)} · {itemCount}{' '}
                  {itemCount === 1 ? 'unit' : 'units'}
                </Text>
                <Text style={styles.billSub}>
                  {item.paymentMode}
                  {item.gstEnabled ? ` · GST ${item.gstRate}%` : ''}
                  {isVoided ? (
                    <Text style={styles.voidText}> · Voided</Text>
                  ) : isPending ? (
                    <Text style={styles.pendingText}> · Pending</Text>
                  ) : (
                    <Text style={styles.paidText}> · Paid</Text>
                  )}
                </Text>
              </View>
              <View style={styles.billRight}>
                <Text
                  style={[
                    styles.billTotal,
                    theme.tabular,
                    isVoided && styles.strikeText,
                  ]}
                >
                  {formatMoney(item.grandTotal)}
                </Text>
                {!isVoided && gstTotal > 0 ? (
                  <Text style={[styles.billItc, theme.tabular]}>
                    ITC {formatMoney(gstTotal)}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="bag-add-outline"
            title={purchases.length === 0 ? 'No purchases yet' : 'No matching bills'}
            subtitle={
              purchases.length === 0
                ? 'Record supplier bills to auto-stock fixtures, track previous cost prices, and claim quarterly Input GST (ITC).'
                : 'Try clearing your search or switching to All Time.'
            }
            actionLabel={
              purchases.length === 0 ? 'Record Purchase' : 'Show All Time'
            }
            onAction={() => {
              if (purchases.length === 0) {
                navigation.navigate('RecordPurchase');
              } else {
                setSearchQuery('');
                setFilter('all');
                setAllTime(true);
              }
            }}
          />
        }
      />

      <PurchaseDetailModal
        purchase={selectedPurchase}
        onClose={() => setSelectedPurchase(null)}
      />
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    headerBtn: {
      padding: 4,
    },
    listContent: {
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.m,
      paddingBottom: 44,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 12,
      gap: 8,
      marginBottom: 10,
    },
    searchInput: {
      flex: 1,
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.regular,
      paddingVertical: 10,
    },
    periodRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: theme.spacing.m,
    },
    monthStepper: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 4,
      paddingVertical: 4,
    },
    monthBtn: {
      width: 30,
      height: 28,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthBtnDisabled: {
      opacity: 0.4,
    },
    monthLabel: {
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
    },
    monthLabelMuted: {
      color: theme.colors.textTertiary,
    },
    allTimePill: {
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    allTimePillActive: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    allTimeText: {
      color: theme.colors.textSecondary,
      fontSize: 12.5,
      fontFamily: theme.fonts.semibold,
    },
    allTimeTextActive: {
      color: theme.colors.textInverse,
    },
    summaryCard: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.xl,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: theme.spacing.m,
      marginBottom: theme.spacing.m,
    },
    summaryEyebrow: {
      color: theme.colors.textTertiary,
      fontSize: 10.5,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 1,
      marginBottom: 10,
    },
    summaryGrid: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    sumCell: {
      flex: 1,
    },
    sumSep: {
      width: 1,
      height: 36,
      backgroundColor: theme.colors.border,
      marginHorizontal: theme.spacing.m,
    },
    sumLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.medium,
      marginBottom: 2,
    },
    sumValue: {
      color: theme.colors.text,
      fontSize: 22,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.5,
    },
    summaryFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
      marginTop: 12,
      paddingTop: 10,
    },
    sumMeta: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontFamily: theme.fonts.medium,
    },
    pendingMeta: {
      color: theme.colors.warning,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
    },
    segmentWrap: {
      marginBottom: theme.spacing.m,
    },
    billCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: 13,
      marginBottom: 10,
      gap: 10,
    },
    billCardVoided: {
      opacity: 0.65,
    },
    billLeft: {
      flex: 1,
      minWidth: 0,
    },
    billTitle: {
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.semibold,
    },
    billMeta: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
      marginTop: 2,
    },
    billSub: {
      color: theme.colors.textSecondary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginTop: 3,
    },
    paidText: {
      color: theme.colors.success,
      fontFamily: theme.fonts.semibold,
    },
    pendingText: {
      color: theme.colors.warning,
      fontFamily: theme.fonts.semibold,
    },
    voidText: {
      color: theme.colors.danger,
      fontFamily: theme.fonts.semibold,
    },
    billRight: {
      alignItems: 'flex-end',
    },
    billTotal: {
      color: theme.colors.text,
      fontSize: 14.5,
      fontFamily: theme.fonts.bold,
    },
    strikeText: {
      textDecorationLine: 'line-through',
      color: theme.colors.textTertiary,
    },
    billItc: {
      color: theme.colors.success,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginTop: 2,
    },
  });

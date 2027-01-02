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
import { useSales } from '../context/SalesContext';
import { isSameMonth, round2 } from '../utils/salesMath';
import {
  formatMonthLabel,
  matchesSaleQuery,
  shiftMonth,
} from '../utils/stockMovements';
import SlidingSegmentedControl from '../components/SlidingSegmentedControl';
import EmptyState from '../components/EmptyState';
import SaleDetailModal from '../components/SaleDetailModal';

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

export default function SalesHistoryScreen({ navigation }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { formatMoney } = useSettings();
  const { sales, loading, refreshSales } = useSales();

  const [filter, setFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [allTime, setAllTime] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedSale, setSelectedSale] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Sales History',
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
          onPress={() => navigation.navigate('RecordSale')}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Record new sale"
        >
          <Ionicons name="add" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, styles.headerBtn, theme.colors.textSecondary, theme.colors.primary]);

  const periodSales = useMemo(() => {
    if (allTime) return sales;
    return sales.filter((s) => isSameMonth(s.soldAt, selectedMonth));
  }, [sales, allTime, selectedMonth]);

  const periodSummary = useMemo(() => {
    let revenue = 0;
    let profit = 0;
    let pendingAmount = 0;
    let count = 0;

    for (const s of periodSales) {
      if (s.status === 'voided') continue;
      count += 1;
      revenue = round2(revenue + (Number(s.grandTotal) || 0));
      profit = round2(profit + (Number(s.profit) || 0));
      if (s.paymentStatus === 'Pending') {
        pendingAmount = round2(pendingAmount + (Number(s.grandTotal) || 0));
      }
    }

    return { revenue, profit, pendingAmount, count };
  }, [periodSales]);

  const filteredSales = useMemo(() => {
    return periodSales.filter((s) => {
      if (filter === 'voided' && s.status !== 'voided') return false;
      if (
        filter === 'paid' &&
        (s.status === 'voided' || s.paymentStatus !== 'Paid')
      ) {
        return false;
      }
      if (
        filter === 'pending' &&
        (s.status === 'voided' || s.paymentStatus !== 'Pending')
      ) {
        return false;
      }
      return matchesSaleQuery(s, searchQuery);
    });
  }, [periodSales, filter, searchQuery]);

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

  const hasFiltersActive =
    Boolean(searchQuery.trim()) || filter !== 'all' || (!allTime && sales.length > 0);

  return (
    <View style={styles.root}>
      <FlatList
        data={filteredSales}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refreshSales}
            tintColor={theme.colors.primary}
          />
        }
        ListHeaderComponent={
          <>
            {/* Search bar */}
            <View style={styles.searchBox}>
              <Ionicons
                name="search-outline"
                size={16}
                color={theme.colors.textTertiary}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Search customer, phone, invoice #, SKU..."
                placeholderTextColor={theme.colors.textTertiary}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
                autoCorrect={false}
              />
              {searchQuery.length > 0 ? (
                <TouchableOpacity
                  onPress={() => setSearchQuery('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Clear sales search"
                >
                  <Ionicons
                    name="close-circle"
                    size={16}
                    color={theme.colors.textTertiary}
                  />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Period Switcher */}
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
                accessibilityRole="button"
                accessibilityLabel="Toggle all time sales"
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

            {/* Period Summary */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryEyebrow}>
                {allTime
                  ? 'ALL TIME'
                  : formatMonthLabel(selectedMonth).toUpperCase()}
              </Text>
              <View style={styles.summaryGrid}>
                <View style={styles.sumCell}>
                  <Text style={styles.sumLabel}>Revenue</Text>
                  <Text style={[styles.sumValue, theme.tabular]}>
                    {formatMoney(periodSummary.revenue)}
                  </Text>
                </View>
                <View style={styles.sumSep} />
                <View style={styles.sumCell}>
                  <Text style={styles.sumLabel}>Profit</Text>
                  <Text
                    style={[
                      styles.sumValue,
                      theme.tabular,
                      { color: theme.colors.success },
                    ]}
                  >
                    {formatMoney(periodSummary.profit)}
                  </Text>
                </View>
              </View>
              <View style={styles.summaryFooter}>
                <Text style={[styles.sumMeta, theme.tabular]}>
                  {periodSummary.count}{' '}
                  {periodSummary.count === 1 ? 'bill' : 'bills'}
                </Text>
                {periodSummary.pendingAmount > 0 ? (
                  <Text style={[styles.pendingMeta, theme.tabular]}>
                    {formatMoney(periodSummary.pendingAmount)} pending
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

          return (
            <TouchableOpacity
              style={[styles.saleCard, isVoided && styles.saleCardVoided]}
              activeOpacity={0.75}
              onPress={() => setSelectedSale(item)}
            >
              <View style={styles.saleLeft}>
                <Text style={styles.saleTitle} numberOfLines={1}>
                  {item.customerName || 'Walk-in Customer'}
                </Text>
                <Text style={[styles.saleMeta, theme.tabular]}>
                  {item.invoiceNumber} · {formatShortDate(item.soldAt)} ·{' '}
                  {itemCount} {itemCount === 1 ? 'unit' : 'units'}
                </Text>
                <Text style={styles.saleSub}>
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
              <View style={styles.saleRight}>
                <Text
                  style={[
                    styles.saleTotal,
                    theme.tabular,
                    isVoided && styles.strikeText,
                  ]}
                >
                  {formatMoney(item.grandTotal)}
                </Text>
                {!isVoided ? (
                  <Text style={[styles.saleProfit, theme.tabular]}>
                    Profit {formatMoney(item.profit)}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title={
              sales.length === 0 ? 'No sales yet' : 'No matching bills'
            }
            subtitle={
              sales.length === 0
                ? 'Record your first customer bill to track revenue, GST, profit, and auto-deduct stock.'
                : 'Try clearing search, switching filters, or viewing All Time.'
            }
            actionLabel={
              sales.length === 0
                ? 'Record Sale'
                : hasFiltersActive
                ? 'Show All Time'
                : 'Record Sale'
            }
            onAction={() => {
              if (sales.length === 0 || !hasFiltersActive) {
                navigation.navigate('RecordSale');
              } else {
                setSearchQuery('');
                setFilter('all');
                setAllTime(true);
              }
            }}
          />
        }
      />

      <SaleDetailModal
        sale={selectedSale}
        onClose={() => setSelectedSale(null)}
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
    saleCard: {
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
    saleCardVoided: {
      opacity: 0.65,
    },
    saleLeft: {
      flex: 1,
      minWidth: 0,
    },
    saleTitle: {
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.semibold,
    },
    saleMeta: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
      marginTop: 2,
    },
    saleSub: {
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
    saleRight: {
      alignItems: 'flex-end',
    },
    saleTotal: {
      color: theme.colors.text,
      fontSize: 14.5,
      fontFamily: theme.fonts.bold,
    },
    strikeText: {
      textDecorationLine: 'line-through',
      color: theme.colors.textTertiary,
    },
    saleProfit: {
      color: theme.colors.success,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginTop: 2,
    },
  });

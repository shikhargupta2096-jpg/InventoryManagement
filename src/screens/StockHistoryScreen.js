import React, { useLayoutEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useInventory } from '../context/InventoryContext';
import { useSales } from '../context/SalesContext';
import { usePurchases } from '../context/PurchasesContext';
import {
  formatMovementTime,
  getMovementMeta,
  matchesMovementFilter,
  summarizeMovements,
} from '../utils/stockMovements';
import SlidingSegmentedControl from '../components/SlidingSegmentedControl';
import EmptyState from '../components/EmptyState';
import SaleDetailModal from '../components/SaleDetailModal';
import PurchaseDetailModal from '../components/PurchaseDetailModal';

const FILTER_SEGMENTS = [
  { key: 'all', label: 'All' },
  { key: 'in', label: 'In' },
  { key: 'out', label: 'Out' },
  { key: 'sales', label: 'Sales' },
];

export default function StockHistoryScreen({ navigation, route }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { products, loading, refresh, getProductMovements } = useInventory();
  const { sales } = useSales();
  const { purchases } = usePurchases();

  const productId = route?.params?.productId;
  const fallbackProduct = route?.params?.product || null;

  const product = useMemo(() => {
    const id = productId || fallbackProduct?.id;
    return products.find((p) => p.id === id) || fallbackProduct;
  }, [products, productId, fallbackProduct]);

  const [filter, setFilter] = useState('all');
  const [selectedSale, setSelectedSale] = useState(null);
  const [selectedPurchase, setSelectedPurchase] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Stock History',
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Close stock history"
        >
          <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, styles.headerBtn, theme.colors.textSecondary]);

  const productMovements = useMemo(() => {
    if (!product?.id) return [];
    return getProductMovements(product.id);
  }, [product?.id, getProductMovements]);

  const summary = useMemo(
    () => summarizeMovements(productMovements),
    [productMovements]
  );

  const filteredMovements = useMemo(
    () => productMovements.filter((m) => matchesMovementFilter(m, filter)),
    [productMovements, filter]
  );

  const findLinkedSale = (movement) => {
    if (
      movement.movementType !== 'sale' &&
      movement.movementType !== 'void_restore'
    ) {
      return null;
    }
    return (
      sales.find(
        (s) =>
          (movement.saleId && s.id === movement.saleId) ||
          (movement.referenceLabel &&
            s.invoiceNumber === movement.referenceLabel)
      ) || null
    );
  };

  const findLinkedPurchase = (movement) => {
    if (
      movement.movementType !== 'purchase' &&
      movement.movementType !== 'purchase_void'
    ) {
      return null;
    }
    return (
      purchases.find(
        (p) =>
          (movement.purchaseId && p.id === movement.purchaseId) ||
          (movement.referenceLabel &&
            p.purchaseNumber === movement.referenceLabel)
      ) || null
    );
  };

  const getToneColors = (tone) => {
    if (tone === 'in') {
      return {
        fg: theme.colors.success,
        bg: theme.colors.successMuted,
        border: theme.colors.successBorder,
      };
    }
    if (tone === 'out' || tone === 'sale') {
      return {
        fg: tone === 'sale' ? theme.colors.text : theme.colors.warning,
        bg:
          tone === 'sale'
            ? theme.colors.surfaceElevated
            : theme.colors.warningMuted,
        border:
          tone === 'sale'
            ? theme.colors.borderStrong
            : theme.colors.warningBorder,
      };
    }
    return {
      fg: theme.colors.textSecondary,
      bg: theme.colors.surfaceElevated,
      border: theme.colors.border,
    };
  };

  if (!product) {
    return (
      <View style={styles.root}>
        <EmptyState
          icon="cube-outline"
          title="Fixture not found"
          subtitle="This fixture may have been deleted."
          actionLabel="Go Back"
          onAction={() => navigation.goBack()}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <FlatList
        data={filteredMovements}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refresh}
            tintColor={theme.colors.primary}
          />
        }
        ListHeaderComponent={
          <>
            {/* Fixture Identity & Summary */}
            <View style={styles.summaryCard}>
              <Text style={styles.eyebrow} numberOfLines={1}>
                {product.category || 'FIXTURE'} · {product.sku}
              </Text>
              <Text style={styles.productName} numberOfLines={2}>
                {product.name}
              </Text>

              <View style={styles.metricsRow}>
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>Current</Text>
                  <Text style={[styles.metricValue, theme.tabular]}>
                    {product.stock}
                  </Text>
                </View>
                <View style={styles.metricSep} />
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>Total In</Text>
                  <Text
                    style={[
                      styles.metricValue,
                      theme.tabular,
                      { color: theme.colors.success },
                    ]}
                  >
                    +{summary.totalIn}
                  </Text>
                </View>
                <View style={styles.metricSep} />
                <View style={styles.metricCell}>
                  <Text style={styles.metricLabel}>Total Out</Text>
                  <Text
                    style={[
                      styles.metricValue,
                      theme.tabular,
                      summary.totalOut > 0 && { color: theme.colors.warning },
                    ]}
                  >
                    −{summary.totalOut}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.segmentWrap}>
              <SlidingSegmentedControl
                segments={FILTER_SEGMENTS}
                selectedKey={filter}
                onSelect={(next) => {
                  Haptics.selectionAsync().catch(() => {});
                  setFilter(next);
                }}
              />
            </View>
          </>
        }
        renderItem={({ item }) => {
          const meta = getMovementMeta(item);
          const tone = getToneColors(meta.resolvedTone);
          const linkedSale = findLinkedSale(item);
          const linkedPurchase = findLinkedPurchase(item);
          const isOpening = item.movementType === 'opening';
          const deltaLabel = isOpening
            ? `${item.nextStock}`
            : item.delta > 0
            ? `+${item.delta}`
            : `${item.delta}`;

          const rowContent = (
            <>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: tone.bg,
                    borderColor: tone.border,
                  },
                ]}
              >
                <Ionicons name={meta.icon} size={17} color={tone.fg} />
              </View>

              <View style={styles.rowCenter}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {meta.title}
                </Text>
                <Text style={[styles.rowMeta, theme.tabular]}>
                  {item.prevStock} → {item.nextStock} units ·{' '}
                  {formatMovementTime(item.createdAt)}
                </Text>
                {item.note ? (
                  <Text style={styles.rowNote} numberOfLines={2}>
                    {item.note}
                  </Text>
                ) : null}
                {linkedSale ? (
                  <Text style={styles.invoiceLink}>
                    View invoice {linkedSale.invoiceNumber} ›
                  </Text>
                ) : linkedPurchase ? (
                  <Text style={styles.invoiceLink}>
                    View bill {linkedPurchase.purchaseNumber} ›
                  </Text>
                ) : null}
              </View>

              <View style={styles.rowRight}>
                <Text
                  style={[
                    styles.deltaText,
                    theme.tabular,
                    !isOpening && item.delta > 0 && { color: theme.colors.success },
                    !isOpening && item.delta < 0 && { color: theme.colors.warning },
                  ]}
                >
                  {deltaLabel}
                </Text>
                {linkedSale || linkedPurchase ? (
                  <Ionicons
                    name="chevron-forward"
                    size={13}
                    color={theme.colors.textTertiary}
                    style={{ marginTop: 2 }}
                  />
                ) : null}
              </View>
            </>
          );

          if (linkedSale) {
            return (
              <TouchableOpacity
                style={styles.rowCard}
                activeOpacity={0.74}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelectedSale(linkedSale);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Open invoice ${linkedSale.invoiceNumber}`}
              >
                {rowContent}
              </TouchableOpacity>
            );
          }

          if (linkedPurchase) {
            return (
              <TouchableOpacity
                style={styles.rowCard}
                activeOpacity={0.74}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelectedPurchase(linkedPurchase);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Open purchase ${linkedPurchase.purchaseNumber}`}
              >
                {rowContent}
              </TouchableOpacity>
            );
          }

          return <View style={styles.rowCard}>{rowContent}</View>;
        }}
        ListEmptyComponent={
          <EmptyState
            icon="time-outline"
            title={
              filter === 'all'
                ? 'No stock movements yet'
                : 'No matching movements'
            }
            subtitle={
              filter === 'all'
                ? 'Future restocks, quick adjustments, edits, and sales for this fixture will appear here.'
                : 'Try switching the filter tab above.'
            }
            actionLabel={filter !== 'all' ? 'Show All' : undefined}
            onAction={filter !== 'all' ? () => setFilter('all') : undefined}
          />
        }
      />

      <SaleDetailModal
        sale={selectedSale}
        onClose={() => setSelectedSale(null)}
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
    summaryCard: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.xl,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: theme.spacing.m,
      marginBottom: theme.spacing.m,
    },
    eyebrow: {
      color: theme.colors.textTertiary,
      fontSize: 10.5,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.9,
      marginBottom: 4,
    },
    productName: {
      color: theme.colors.text,
      fontSize: 19,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.4,
      marginBottom: 14,
    },
    metricsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
      paddingTop: 12,
    },
    metricCell: {
      flex: 1,
    },
    metricSep: {
      width: 1,
      height: 30,
      backgroundColor: theme.colors.border,
      marginHorizontal: 12,
    },
    metricLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginBottom: 2,
    },
    metricValue: {
      color: theme.colors.text,
      fontSize: 20,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.4,
    },
    segmentWrap: {
      marginBottom: theme.spacing.m,
    },
    rowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: 12,
      marginBottom: 9,
      gap: 11,
    },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: 11,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowCenter: {
      flex: 1,
      minWidth: 0,
    },
    rowTitle: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    rowMeta: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 2,
    },
    rowNote: {
      color: theme.colors.textSecondary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
      marginTop: 3,
    },
    invoiceLink: {
      color: theme.colors.primary,
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
      marginTop: 3,
    },
    rowRight: {
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    deltaText: {
      color: theme.colors.text,
      fontSize: 15,
      fontFamily: theme.fonts.bold,
    },
  });

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import ProductCard from '../components/ProductCard';
import SkeletonList from '../components/SkeletonList';
import EmptyState from '../components/EmptyState';
import SlidingSegmentedControl from '../components/SlidingSegmentedControl';
import StockAdjustModal from '../components/StockAdjustModal';
import ProductDetailSheet from '../components/ProductDetailSheet';
import AmbientBackdrop from '../components/AmbientBackdrop';

export default function AlertsScreen({ navigation, route }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { products, loading, stats, refresh, adjustStock, setStock } =
    useInventory();
  const { showToast } = useToast();
  const [filter, setFilter] = useState(route?.params?.initialFilter || 'all');
  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);

  const handleAdjustStock = (id, delta) => {
    const item = products.find((p) => p.id === id);
    const prevStock = Number(item?.stock) || 0;
    const nextStock = Math.max(0, prevStock + delta);
    adjustStock(id, delta);
    if (item && prevStock > 0 && nextStock === 0) {
      showToast({
        message: `${item.name} marked out of stock`,
        tone: 'default',
        actionLabel: 'Undo',
        onAction: () => setStock(id, prevStock),
      });
    }
  };

  const handleSetStock = async (id, nextValue, meta) => {
    const item = products.find((p) => p.id === id);
    const prevStock = Number(item?.stock) || 0;
    await setStock(id, nextValue, meta);
    if (item) {
      showToast({
        message: `${item.sku}: ${prevStock} → ${nextValue} units`,
        tone: 'success',
        actionLabel: 'Undo',
        onAction: () =>
          setStock(id, prevStock, {
            movementType: 'manual_set',
            reason: 'Undo stock update',
          }),
      });
    }
  };

  useEffect(() => {
    if (route?.params?.initialFilter) {
      setFilter(route.params.initialFilter);
    }
  }, [route?.params?.initialFilter]);

  const items =
    filter === 'out'
      ? stats.outOfStockItems
      : filter === 'low'
      ? stats.lowStockItems
      : stats.needsAttention;

  const segments = [
    { key: 'all', label: 'All', count: stats.alertCount },
    { key: 'out', label: 'Out', count: stats.outOfStockCount },
    { key: 'low', label: 'Low', count: stats.lowStockCount },
  ];

  const handleSelect = (key) => {
    Haptics.selectionAsync().catch(() => {});
    setFilter(key);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop />
      <View style={styles.header}>
        <Text style={styles.title}>Alerts</Text>
        <View
          style={[
            styles.countBadge,
            stats.alertCount > 0 && styles.countBadgeActive,
          ]}
        >
          <Text
            style={[
              styles.countText,
              theme.tabular,
              stats.alertCount > 0 && { color: theme.colors.warning },
            ]}
          >
            {stats.alertCount}
          </Text>
        </View>
      </View>

      <View style={styles.segmentWrap}>
        <SlidingSegmentedControl
          segments={segments}
          selectedKey={filter}
          onSelect={handleSelect}
        />
      </View>

      {loading ? (
        <SkeletonList count={4} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ProductCard
              item={item}
              onPress={(product) => setDetailProduct(product)}
              onAdjustStock={handleAdjustStock}
              onPressStock={setStockModalProduct}
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={refresh}
              tintColor={theme.colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="checkmark-circle-outline"
              title="All stocked up"
              subtitle="No lighting products match this alert filter right now."
              actionLabel={filter !== 'all' ? 'Show all alerts' : 'View Catalog'}
              onAction={() => {
                if (filter !== 'all') {
                  setFilter('all');
                } else {
                  navigation.navigate('Catalog');
                }
              }}
            />
          }
        />
      )}

      <ProductDetailSheet
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        onAdjustStock={(p) => setStockModalProduct(p)}
        onEdit={(product) => navigation.navigate('ProductForm', { product })}
        onRecordSale={(p) =>
          navigation.navigate('RecordSale', { initialProduct: p })
        }
        onViewStockHistory={(p) =>
          navigation.navigate('StockHistory', { productId: p.id, product: p })
        }
      />

      <StockAdjustModal
        product={stockModalProduct}
        onClose={() => setStockModalProduct(null)}
        onConfirm={handleSetStock}
      />
    </SafeAreaView>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.s,
      paddingBottom: theme.spacing.sm,
    },
    title: {
      color: theme.colors.text,
      fontSize: 28,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.6,
    },
    countBadge: {
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.borderRadius.pill,
      paddingHorizontal: 9,
      paddingVertical: 2,
      marginTop: 4,
    },
    countBadgeActive: {
      backgroundColor: theme.colors.warningMuted,
      borderColor: theme.colors.warningBorder,
    },
    countText: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    segmentWrap: {
      paddingHorizontal: theme.spacing.m,
      marginBottom: theme.spacing.m,
    },
    listContent: {
      paddingHorizontal: theme.spacing.m,
      paddingBottom: 168,
    },
  });

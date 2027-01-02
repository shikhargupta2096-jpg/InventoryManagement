import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { getStockStatus } from '../utils/constants';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import ProductCard from '../components/ProductCard';
import ProductGridCard from '../components/ProductGridCard';
import SkeletonList from '../components/SkeletonList';
import EmptyState from '../components/EmptyState';
import SlidingChipGroup from '../components/SlidingChipGroup';
import StockAdjustModal from '../components/StockAdjustModal';
import ProductDetailSheet from '../components/ProductDetailSheet';
import AmbientBackdrop from '../components/AmbientBackdrop';

const SORT_OPTIONS = [
  { key: 'name', label: 'A–Z' },
  { key: 'stock_asc', label: 'Stock ↑' },
  { key: 'value_desc', label: 'Value ↓' },
];

export default function InventoryListScreen({ navigation, route }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { products, categories, loading, refresh, adjustStock, setStock } =
    useInventory();
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState(
    route?.params?.initialCategory || 'ALL'
  );
  const [sortIndex, setSortIndex] = useState(0);
  const [viewMode, setViewMode] = useState('list');
  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);
  const searchInputRef = useRef(null);

  const isGrid = viewMode === 'grid';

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

  const handleToggleView = () => {
    Haptics.selectionAsync().catch(() => {});
    setViewMode((prev) => (prev === 'list' ? 'grid' : 'list'));
  };

  useEffect(() => {
    if (route?.params?.initialCategory) {
      setActiveFilter(route.params.initialCategory);
    }
  }, [route?.params?.initialCategory, route?.params?.filterNonce]);

  useEffect(() => {
    if (!route?.params?.focusSearchNonce) return;
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 180);
    return () => clearTimeout(timer);
  }, [route?.params?.focusSearchNonce]);

  const filterChips = useMemo(
    () => [
      { key: 'ALL', label: 'All' },
      { key: 'LOW', label: 'Low Stock' },
      { key: 'OUT', label: 'Out' },
      ...categories.map((c) => ({ key: c.key, label: c.label })),
    ],
    [categories]
  );

  const activeSort = SORT_OPTIONS[sortIndex];

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = products.filter((item) => {
      const status = getStockStatus(item.stock, item.minStock);

      if (activeFilter === 'LOW' && status !== 'low') return false;
      if (activeFilter === 'OUT' && status !== 'out') return false;
      if (
        activeFilter !== 'ALL' &&
        activeFilter !== 'LOW' &&
        activeFilter !== 'OUT' &&
        item.category !== activeFilter
      ) {
        return false;
      }

      if (!query) return true;
      return (
        item.name?.toLowerCase().includes(query) ||
        item.sku?.toLowerCase().includes(query) ||
        item.finish?.toLowerCase().includes(query) ||
        item.colorTemp?.toLowerCase().includes(query) ||
        item.wattage?.toLowerCase().includes(query)
      );
    });

    return [...filtered].sort((a, b) => {
      if (activeSort.key === 'stock_asc') {
        return (Number(a.stock) || 0) - (Number(b.stock) || 0);
      }
      if (activeSort.key === 'value_desc') {
        const valA = (Number(a.stock) || 0) * (Number(a.price) || 0);
        const valB = (Number(b.stock) || 0) * (Number(b.price) || 0);
        return valB - valA;
      }
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
  }, [products, searchQuery, activeFilter, activeSort.key]);

  const listData = useMemo(() => {
    if (isGrid && filteredProducts.length % 2 === 1) {
      return [...filteredProducts, { id: '__grid_spacer__', __spacer: true }];
    }
    return filteredProducts;
  }, [filteredProducts, isGrid]);

  const handleSelectFilter = (key) => {
    Haptics.selectionAsync().catch(() => {});
    setActiveFilter(key);
  };

  const handleCycleSort = () => {
    Haptics.selectionAsync().catch(() => {});
    setSortIndex((prev) => (prev + 1) % SORT_OPTIONS.length);
  };

  const handleOpenDetail = (product) => {
    setDetailProduct(product);
  };

  const handleEdit = (product) => {
    navigation.navigate('ProductForm', { product });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop />
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Catalog</Text>
          <View style={styles.countBadge}>
            <Text style={[styles.countText, theme.tabular]}>
              {products.length}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.shareCatalogBtn}
            activeOpacity={0.75}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              navigation.navigate('ShareCatalog', {
                initialCategory: activeFilter,
              });
            }}
            accessibilityRole="button"
            accessibilityLabel="Share catalog PDF"
          >
            <Ionicons
              name="share-outline"
              size={17}
              color={theme.colors.textSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.shareCatalogBtn}
            activeOpacity={0.75}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              navigation.navigate('Settings');
            }}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
          >
            <Ionicons
              name="settings-outline"
              size={17}
              color={theme.colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchWrapper}>
        <View style={styles.searchBox}>
          <Ionicons
            name="search-outline"
            size={17}
            color={theme.colors.textTertiary}
          />
          <TextInput
            ref={searchInputRef}
            style={styles.searchInput}
            placeholder="Search name, SKU, finish, 3000K..."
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
            >
              <Ionicons
                name="close-circle"
                size={17}
                color={theme.colors.textTertiary}
              />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <View style={styles.chipsOuter}>
        <SlidingChipGroup
          horizontal
          items={filterChips}
          selectedKey={activeFilter}
          onSelect={handleSelectFilter}
          contentContainerStyle={styles.chipsContent}
          itemStyle={styles.chip}
          gap={7}
          renderItem={(chip, isActive) => (
            <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
              {chip.label}
            </Text>
          )}
        />
      </View>

      <View style={styles.toolbar}>
        <Text style={[styles.resultCount, theme.tabular]}>
          {filteredProducts.length}{' '}
          {filteredProducts.length === 1 ? 'product' : 'products'}
        </Text>
        <View style={styles.toolbarActions}>
          <TouchableOpacity
            style={styles.sortButton}
            onPress={handleCycleSort}
            activeOpacity={0.7}
          >
            <Ionicons
              name="swap-vertical-outline"
              size={13}
              color={theme.colors.textSecondary}
            />
            <Text style={styles.sortText}>{activeSort.label}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.viewToggleBtn}
            onPress={handleToggleView}
            activeOpacity={0.7}
            accessibilityLabel={
              isGrid ? 'Switch to list view' : 'Switch to grid view'
            }
          >
            <Ionicons
              name={isGrid ? 'list-outline' : 'grid-outline'}
              size={15}
              color={theme.colors.textSecondary}
            />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <SkeletonList count={6} />
      ) : (
        <FlatList
          key={viewMode}
          numColumns={isGrid ? 2 : 1}
          data={listData}
          keyExtractor={(item) => item.id}
          columnWrapperStyle={isGrid ? styles.gridRow : undefined}
          renderItem={({ item }) => {
            if (item.__spacer) {
              return <View style={styles.gridSpacer} />;
            }
            if (isGrid) {
              return (
                <ProductGridCard
                  item={item}
                  onPress={handleOpenDetail}
                  onAdjustStock={handleAdjustStock}
                  onPressStock={setStockModalProduct}
                />
              );
            }
            return (
              <ProductCard
                item={item}
                onPress={handleOpenDetail}
                onAdjustStock={handleAdjustStock}
                onPressStock={setStockModalProduct}
              />
            );
          }}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={false}
              onRefresh={refresh}
              tintColor={theme.colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={
                searchQuery || activeFilter !== 'ALL'
                  ? 'search-outline'
                  : 'cube-outline'
              }
              title={
                searchQuery || activeFilter !== 'ALL'
                  ? 'No matching products'
                  : 'Your catalog is empty'
              }
              subtitle={
                searchQuery || activeFilter !== 'ALL'
                  ? 'Try clearing your search or switching category filters.'
                  : 'Tap the + button in the bottom right to add your first product.'
              }
              actionLabel={
                searchQuery || activeFilter !== 'ALL'
                  ? 'Clear filters'
                  : 'Add Product'
              }
              onAction={() => {
                if (searchQuery || activeFilter !== 'ALL') {
                  setSearchQuery('');
                  setActiveFilter('ALL');
                } else {
                  navigation.navigate('ProductForm');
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
        onEdit={handleEdit}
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
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.s,
      paddingBottom: theme.spacing.sm,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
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
    countText: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    shareCatalogBtn: {
      width: 34,
      height: 34,
      borderRadius: theme.borderRadius.pill,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchWrapper: {
      paddingHorizontal: theme.spacing.m,
      marginBottom: 10,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.borderRadius.m,
      paddingHorizontal: 12,
      height: 42,
    },
    searchInput: {
      flex: 1,
      color: theme.colors.text,
      fontSize: 14,
      paddingVertical: 0,
    },
    chipsOuter: {
      marginBottom: 10,
    },
    chipsContent: {
      paddingHorizontal: theme.spacing.m,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    chipText: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontWeight: '500',
    },
    chipTextActive: {
      color: theme.colors.primary,
      fontWeight: '600',
    },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.m,
      paddingBottom: 8,
    },
    resultCount: {
      color: theme.colors.textTertiary,
      fontSize: 12,
      fontWeight: '500',
    },
    toolbarActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    sortButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      height: 28,
      borderRadius: theme.borderRadius.s,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    viewToggleBtn: {
      width: 28,
      height: 28,
      borderRadius: theme.borderRadius.s,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    gridRow: {
      gap: 10,
    },
    gridSpacer: {
      flex: 1,
    },
    sortText: {
      color: theme.colors.textSecondary,
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
    },
    listContent: {
      paddingHorizontal: theme.spacing.m,
      paddingBottom: 168,
    },
  });

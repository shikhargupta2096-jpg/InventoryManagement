import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { getCategoryIcon } from '../utils/constants';
import { useInventory } from '../context/InventoryContext';
import { useSales } from '../context/SalesContext';
import { usePurchases } from '../context/PurchasesContext';
import { useToast } from '../context/ToastContext';
import { buildQuarterlyGstReport, getFyQuarter } from '../utils/gstReport';
import ProductCard from '../components/ProductCard';
import SkeletonList from '../components/SkeletonList';
import StockAdjustModal from '../components/StockAdjustModal';
import ProductDetailSheet from '../components/ProductDetailSheet';
import AnimatedNumber from '../components/AnimatedNumber';
import AnimatedProgressBar from '../components/AnimatedProgressBar';
import AmbientBackdrop from '../components/AmbientBackdrop';

const THEME_META = {
  dark: { icon: 'moon-outline', label: 'Dark' },
  light: { icon: 'sunny-outline', label: 'Light' },
  system: { icon: 'phone-portrait-outline', label: 'Auto' },
};

export default function DashboardScreen({ navigation }) {
  const { theme, mode, cycleMode } = useTheme();
  const { isSupabaseConfigured, user } = useAuth();
  const { formatMoney } = useSettings();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const {
    products,
    loading,
    isLive,
    syncError,
    stats,
    categories,
    refresh,
    adjustStock,
    setStock,
  } = useInventory();
  const { sales, monthlySummary } = useSales();
  const { purchases } = usePurchases();
  const { showToast } = useToast();

  const quarterReport = useMemo(
    () =>
      buildQuarterlyGstReport({
        sales,
        purchases,
        quarter: getFyQuarter(new Date()),
        includeNonGstSales: true,
      }),
    [sales, purchases]
  );
  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);
  const scrollY = useRef(new Animated.Value(0)).current;

  const eyebrowOpacity = scrollY.interpolate({
    inputRange: [0, 38],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const eyebrowTranslateY = scrollY.interpolate({
    inputRange: [0, 38],
    outputRange: [0, -6],
    extrapolate: 'clamp',
  });

  const titleScale = scrollY.interpolate({
    inputRange: [0, 56],
    outputRange: [1, 0.9],
    extrapolate: 'clamp',
  });

  const titleTranslateY = scrollY.interpolate({
    inputRange: [0, 56],
    outputRange: [0, -4],
    extrapolate: 'clamp',
  });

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

  const themeMeta = THEME_META[mode] || THEME_META.dark;

  const handleCycleTheme = () => {
    Haptics.selectionAsync().catch(() => {});
    cycleMode();
  };

  const handleOpenAlerts = (filter = 'all') => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('Alerts', { initialFilter: filter });
  };

  const handleOpenProduct = (product) => {
    setDetailProduct(product);
  };

  const handleEditProduct = (product) => {
    navigation.navigate('ProductForm', { product });
  };

  const handleOpenSearch = () => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('Catalog', {
      focusSearchNonce: Date.now(),
    });
  };

  const handleOpenCategory = (categoryKey) => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('Catalog', {
      initialCategory: categoryKey,
      filterNonce: Date.now(),
    });
  };

  const isSignedInCloud = isSupabaseConfigured && Boolean(user);
  const pillLabel = isLive
    ? 'Live'
    : isSignedInCloud && !syncError
    ? 'Syncing'
    : 'Offline';
  const pillDotColor = isLive
    ? theme.colors.success
    : isSignedInCloud && syncError
    ? theme.colors.warning
    : theme.colors.textTertiary;
  const pillTextColor = isLive
    ? theme.colors.success
    : isSignedInCloud && syncError
    ? theme.colors.warning
    : theme.colors.textSecondary;

  const attentionPreview = stats.needsAttention.slice(0, 3);
  const maxCatValue = stats.categoryBreakdown.reduce(
    (max, c) => Math.max(max, c.value),
    1
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AmbientBackdrop />
      <Animated.ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={refresh}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* Header with smooth scroll-linked subtle collapse */}
        <View style={styles.header}>
          <View>
            <Animated.Text
              style={[
                styles.eyebrow,
                {
                  opacity: eyebrowOpacity,
                  transform: [{ translateY: eyebrowTranslateY }],
                },
              ]}
            >
              LIGHTING INVENTORY
            </Animated.Text>
            <Animated.Text
              style={[
                styles.title,
                {
                  transform: [
                    { translateY: titleTranslateY },
                    { scale: titleScale },
                  ],
                },
              ]}
            >
              Overview
            </Animated.Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.iconActionBtn}
              onPress={handleOpenSearch}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Search catalog"
            >
              <Ionicons
                name="search-outline"
                size={15}
                color={theme.colors.textSecondary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.syncPill,
                isLive ? styles.syncPillLive : styles.syncPillOffline,
              ]}
              activeOpacity={0.75}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                navigation.navigate('Settings');
              }}
              accessibilityRole="button"
              accessibilityLabel="Open settings"
            >
              <View
                style={[styles.syncDot, { backgroundColor: pillDotColor }]}
              />
              <Text style={[styles.syncText, { color: pillTextColor }]}>
                {pillLabel}
              </Text>
              <Ionicons
                name="settings-outline"
                size={12}
                color={
                  isLive
                    ? theme.colors.success
                    : isSignedInCloud && syncError
                    ? theme.colors.warning
                    : theme.colors.textTertiary
                }
              />
            </TouchableOpacity>

            {/* 3-state theme cycle: Dark → Light → Auto */}
            <TouchableOpacity
              style={[
                styles.themeBtn,
                mode === 'system' && styles.themeBtnAuto,
              ]}
              onPress={handleCycleTheme}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Theme mode: ${themeMeta.label}. Tap to switch.`}
            >
              <Ionicons
                name={themeMeta.icon}
                size={15}
                color={
                  mode === 'system'
                    ? theme.colors.primary
                    : theme.colors.textSecondary
                }
              />
              {mode === 'system' ? (
                <Text style={styles.themeAutoLabel}>Auto</Text>
              ) : null}
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <SkeletonList count={4} />
        ) : (
          <>
            {/* Hero Total Inventory Value Card */}
            <View style={styles.heroCard}>
              <Text style={styles.heroLabel}>TOTAL INVENTORY VALUE</Text>
              <AnimatedNumber
                value={stats.totalValue}
                format={(n) => formatMoney(Math.round(n))}
                duration={520}
                style={[styles.heroValue, theme.tabular]}
              />
              <View style={styles.heroDivider} />
              <View style={styles.heroMetaRow}>
                <View style={styles.heroMetaItem}>
                  <Ionicons
                    name="cube-outline"
                    size={14}
                    color={theme.colors.textTertiary}
                  />
                  <AnimatedNumber
                    value={stats.totalItems}
                    format={(n) => Math.round(n).toLocaleString()}
                    duration={440}
                    style={[styles.heroMetaValue, theme.tabular]}
                  />
                  <Text style={styles.heroMetaLabel}>units</Text>
                </View>

                <View style={styles.heroMetaSep} />

                <View style={styles.heroMetaItem}>
                  <Ionicons
                    name="pricetag-outline"
                    size={14}
                    color={theme.colors.textTertiary}
                  />
                  <AnimatedNumber
                    value={stats.totalSkus}
                    format={(n) => String(Math.round(n))}
                    duration={360}
                    style={[styles.heroMetaValue, theme.tabular]}
                  />
                  <Text style={styles.heroMetaLabel}>SKUs</Text>
                </View>
              </View>
            </View>

            {/* Balanced 2-Column Alert KPI Row */}
            <View style={styles.kpiRow}>
              <TouchableOpacity
                style={[
                  styles.kpiCard,
                  stats.lowStockCount > 0 && styles.kpiCardActive,
                ]}
                onPress={() => handleOpenAlerts('low')}
                activeOpacity={0.75}
              >
                <View style={styles.kpiTop}>
                  <Text style={styles.kpiLabel}>Low Stock</Text>
                  <Ionicons
                    name="warning-outline"
                    size={15}
                    color={
                      stats.lowStockCount > 0
                        ? theme.colors.warning
                        : theme.colors.textTertiary
                    }
                  />
                </View>
                <AnimatedNumber
                  value={stats.lowStockCount}
                  format={(n) => String(Math.round(n))}
                  duration={320}
                  style={[
                    styles.kpiValue,
                    theme.tabular,
                    stats.lowStockCount > 0 && { color: theme.colors.warning },
                  ]}
                />
                <Text style={styles.kpiHint}>Tap to restock</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.kpiCard,
                  stats.outOfStockCount > 0 && styles.kpiCardActive,
                ]}
                onPress={() => handleOpenAlerts('out')}
                activeOpacity={0.75}
              >
                <View style={styles.kpiTop}>
                  <Text style={styles.kpiLabel}>Out of Stock</Text>
                  <Ionicons
                    name="alert-circle-outline"
                    size={15}
                    color={
                      stats.outOfStockCount > 0
                        ? theme.colors.danger
                        : theme.colors.textTertiary
                    }
                  />
                </View>
                <AnimatedNumber
                  value={stats.outOfStockCount}
                  format={(n) => String(Math.round(n))}
                  duration={320}
                  style={[
                    styles.kpiValue,
                    theme.tabular,
                    stats.outOfStockCount > 0 && { color: theme.colors.danger },
                  ]}
                />
                <Text style={styles.kpiHint}>Needs reorder</Text>
              </TouchableOpacity>
            </View>

            {/* Monthly Sales & Profit Card */}
            <TouchableOpacity
              style={styles.salesBannerCard}
              activeOpacity={0.78}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                navigation.navigate('SalesHistory');
              }}
              accessibilityRole="button"
              accessibilityLabel="Open sales history"
            >
              <View style={styles.salesBannerLeft}>
                <Text style={styles.salesEyebrow}>THIS MONTH&apos;S SALES</Text>
                <Text style={[styles.salesValue, theme.tabular]}>
                  {formatMoney(monthlySummary.revenue)}
                </Text>
                <Text style={[styles.salesSub, theme.tabular]}>
                  Profit {formatMoney(monthlySummary.profit)} ·{' '}
                  {monthlySummary.count}{' '}
                  {monthlySummary.count === 1 ? 'bill' : 'bills'}
                  {monthlySummary.pendingAmount > 0
                    ? ` · ${formatMoney(monthlySummary.pendingAmount)} due`
                    : ''}
                </Text>
              </View>
              <View style={styles.salesArrow}>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={theme.colors.textTertiary}
                />
              </View>
            </TouchableOpacity>

            {/* Compact Quarterly GST Shortcut */}
            <TouchableOpacity
              style={styles.gstBannerCard}
              activeOpacity={0.78}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                navigation.navigate('GstReport');
              }}
              accessibilityRole="button"
              accessibilityLabel="Open quarterly GST report"
            >
              <View style={styles.gstBannerLeft}>
                <View style={styles.gstIconWrap}>
                  <Ionicons
                    name="stats-chart-outline"
                    size={16}
                    color={theme.colors.text}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.gstTitle}>
                    GST · {quarterReport.quarter.shortLabel}
                  </Text>
                  <Text style={[styles.gstSub, theme.tabular]}>
                    {quarterReport.displayedUnitsSold} sold ·{' '}
                    {quarterReport.totalUnitsPurchased} bought · Net{' '}
                    {formatMoney(Math.abs(quarterReport.netGstPayable))}
                    {quarterReport.netGstPayable < 0 ? ' ITC' : ''}
                  </Text>
                </View>
              </View>
              <Ionicons
                name="chevron-forward"
                size={15}
                color={theme.colors.textTertiary}
              />
            </TouchableOpacity>

            {/* Needs Attention Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Needs Attention</Text>
                {stats.needsAttention.length > 0 ? (
                  <TouchableOpacity
                    onPress={() => handleOpenAlerts('all')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.seeAll}>
                      See all ({stats.needsAttention.length})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {attentionPreview.length > 0 ? (
                attentionPreview.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    onPress={handleOpenProduct}
                    onAdjustStock={handleAdjustStock}
                    onPressStock={setStockModalProduct}
                  />
                ))
              ) : (
                <View style={styles.allGoodCard}>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color={theme.colors.success}
                  />
                  <Text style={styles.allGoodText}>
                    All SKUs are healthy and above minimum stock.
                  </Text>
                </View>
              )}
            </View>

            {/* Category Breakdown */}
            {stats.categoryBreakdown.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>By Category</Text>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('CategoryManager')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.seeAll}>Manage</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.categoryCard}>
                  {stats.categoryBreakdown.map((cat, idx) => {
                    const pct = Math.max(
                      4,
                      Math.round((cat.value / maxCatValue) * 100)
                    );
                    const isLast = idx === stats.categoryBreakdown.length - 1;
                    return (
                      <TouchableOpacity
                        key={cat.category}
                        activeOpacity={0.7}
                        onPress={() => handleOpenCategory(cat.category)}
                        style={[
                          styles.catRow,
                          !isLast && styles.catRowBorder,
                        ]}
                      >
                        <View style={styles.catTop}>
                          <View style={styles.catLeft}>
                            <Ionicons
                              name={getCategoryIcon(cat.category, categories)}
                              size={15}
                              color={theme.colors.textSecondary}
                            />
                            <Text style={styles.catName}>{cat.category}</Text>
                            <Text style={[styles.catUnits, theme.tabular]}>
                              {cat.units} units
                            </Text>
                          </View>
                          <View style={styles.catRight}>
                            <AnimatedNumber
                              value={cat.value}
                              format={(n) => formatMoney(Math.round(n))}
                              duration={440}
                              style={[styles.catValue, theme.tabular]}
                            />
                            <Ionicons
                              name="chevron-forward"
                              size={13}
                              color={theme.colors.textTertiary}
                            />
                          </View>
                        </View>
                        <AnimatedProgressBar
                          percent={pct}
                          color={theme.colors.bar}
                          trackStyle={styles.barTrack}
                          fillStyle={styles.barFill}
                          duration={480}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        )}
      </Animated.ScrollView>

      <ProductDetailSheet
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        onAdjustStock={(p) => setStockModalProduct(p)}
        onEdit={handleEditProduct}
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
    container: {
      flex: 1,
    },
    content: {
      paddingHorizontal: theme.spacing.m,
      paddingBottom: 168,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      paddingTop: theme.spacing.s,
      paddingBottom: theme.spacing.l,
    },
    eyebrow: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontWeight: '600',
      letterSpacing: 1.2,
      marginBottom: 4,
    },
    title: {
      color: theme.colors.text,
      fontSize: 28,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.6,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 4,
    },
    iconActionBtn: {
      width: 30,
      height: 30,
      borderRadius: theme.borderRadius.pill,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    syncPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: theme.borderRadius.pill,
      borderWidth: 1,
    },
    syncPillOffline: {
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
    },
    syncPillLive: {
      backgroundColor: theme.colors.successMuted,
      borderColor: theme.colors.successBorder,
    },
    syncDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    syncText: {
      fontSize: 11,
      fontWeight: '600',
    },
    themeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      minWidth: 32,
      height: 30,
      paddingHorizontal: 8,
      borderRadius: theme.borderRadius.pill,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    themeBtnAuto: {
      backgroundColor: theme.colors.primaryMuted,
      borderColor: theme.colors.primaryBorder,
    },
    themeAutoLabel: {
      color: theme.colors.primary,
      fontSize: 11,
      fontWeight: '600',
    },
    heroCard: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.xl,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: theme.spacing.l,
      marginBottom: 12,
    },
    heroLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontWeight: '600',
      letterSpacing: 0.9,
      marginBottom: 8,
    },
    heroValue: {
      color: theme.colors.text,
      fontSize: 36,
      fontFamily: theme.fonts.bold,
      letterSpacing: -1,
    },
    heroDivider: {
      height: 1,
      backgroundColor: theme.colors.border,
      marginVertical: theme.spacing.m,
    },
    heroMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    heroMetaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    heroMetaValue: {
      color: theme.colors.text,
      fontSize: 14,
      fontWeight: '600',
    },
    heroMetaLabel: {
      color: theme.colors.textTertiary,
      fontSize: 13,
    },
    heroMetaSep: {
      width: 1,
      height: 14,
      backgroundColor: theme.colors.border,
      marginHorizontal: theme.spacing.m,
    },
    kpiRow: {
      flexDirection: 'row',
      gap: 12,
      marginBottom: 12,
    },
    salesBannerCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 14,
      marginBottom: 10,
    },
    gstBannerCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 11,
      marginBottom: theme.spacing.xl,
      gap: 10,
    },
    gstBannerLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    gstIconWrap: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: theme.colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    gstTitle: {
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
    },
    gstSub: {
      color: theme.colors.textSecondary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
      marginTop: 1,
    },
    salesBannerLeft: {
      flex: 1,
    },
    salesEyebrow: {
      color: theme.colors.textTertiary,
      fontSize: 10.5,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.9,
      marginBottom: 3,
    },
    salesValue: {
      color: theme.colors.text,
      fontSize: 22,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.5,
    },
    salesSub: {
      color: theme.colors.textSecondary,
      fontSize: 11.5,
      fontFamily: theme.fonts.medium,
      marginTop: 2,
    },
    salesArrow: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 12,
    },
    kpiCard: {
      flex: 1,
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: theme.spacing.m,
    },
    kpiCardActive: {
      borderColor: theme.colors.borderStrong,
    },
    kpiTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    kpiLabel: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontWeight: '500',
    },
    kpiValue: {
      color: theme.colors.text,
      fontSize: 28,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.5,
      marginBottom: 2,
    },
    kpiHint: {
      color: theme.colors.textTertiary,
      fontSize: 11,
    },
    section: {
      marginBottom: theme.spacing.xl,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    sectionTitle: {
      color: theme.colors.text,
      fontSize: 15,
      fontWeight: '600',
      letterSpacing: -0.2,
    },
    seeAll: {
      color: theme.colors.link,
      fontSize: 12,
      fontWeight: '600',
    },
    allGoodCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: theme.spacing.m,
    },
    allGoodText: {
      color: theme.colors.textSecondary,
      fontSize: 13,
      flex: 1,
    },
    categoryCard: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      paddingHorizontal: theme.spacing.m,
    },
    catRow: {
      paddingVertical: 12,
    },
    catRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    catTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    catLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    catName: {
      color: theme.colors.text,
      fontSize: 13,
      fontWeight: '500',
    },
    catUnits: {
      color: theme.colors.textTertiary,
      fontSize: 11,
    },
    catRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    catValue: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    barTrack: {
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.colors.surfaceElevated,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: 2,
    },
  });

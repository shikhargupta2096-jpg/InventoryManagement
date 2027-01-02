import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  Animated,
  Easing,
  PanResponder,
  Share,
  Platform,
  ScrollView,
  useWindowDimensions,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import PortalOverlay from './PortalOverlay';
import GlassSurface from './GlassSurface';
import {
  getCategoryIcon,
  getColorTempMeta,
  getStockStatus,
  hexToRgba,
} from '../utils/constants';
import { groupActiveBatchesByPrice } from '../utils/stockBatches';

const DISMISS_DISTANCE = 75;
const DISMISS_VELOCITY = 0.45;

export default function ProductDetailSheet({
  product,
  onClose,
  onAdjustStock,
  onEdit,
  onRecordSale,
  onViewStockHistory,
}) {
  const { theme } = useTheme();
  const { formatMoney, applyQuoteMarkup } = useSettings();
  const { products, categories, getProductBatches, getProductStockValue } =
    useInventory();
  const { showToast } = useToast();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const styles = useMemo(() => createStyles(theme), [theme]);

  // Only wrap in ScrollView on short screens so gestures never fight Android ScrollView
  const useScrollWrapper = windowHeight < 660;
  const offscreenY = Math.max(640, windowHeight * 0.85);

  // Keep live product synced if stock changes while sheet stays open
  const liveProduct = useMemo(() => {
    if (!product) return null;
    return products.find((p) => p.id === product.id) || product;
  }, [product, products]);

  const [visible, setVisible] = useState(false);
  const [quoteQty, setQuoteQty] = useState(1);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [liveProduct?.imageUrl]);

  // JS-driven Animated.Values ensure reliable live PanResponder.setValue inside Android Fabric Modal
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offscreenY)).current;
  const isClosingRef = useRef(false);
  const offscreenYRef = useRef(offscreenY);
  const useScrollWrapperRef = useRef(useScrollWrapper);
  const scrollOffsetRef = useRef(0);
  offscreenYRef.current = offscreenY;
  useScrollWrapperRef.current = useScrollWrapper;

  useEffect(() => {
    if (product) {
      isClosingRef.current = false;
      scrollOffsetRef.current = 0;
      setQuoteQty(1);
      backdropOpacity.stopAnimation();
      translateY.stopAnimation();
      backdropOpacity.setValue(0);
      translateY.setValue(offscreenYRef.current);
      setVisible(true);
    } else if (visible && !isClosingRef.current) {
      setVisible(false);
    }
  }, [product, backdropOpacity, translateY, visible]);

  const handleModalShow = useCallback(() => {
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        stiffness: 320,
        damping: 30,
        mass: 0.82,
        useNativeDriver: false,
      }),
    ]).start();
  }, [backdropOpacity, translateY]);

  useEffect(() => {
    if (!visible || !product) return undefined;
    const rafId = requestAnimationFrame(() => handleModalShow());
    return () => cancelAnimationFrame(rafId);
  }, [visible, product, handleModalShow]);

  const finishClose = useCallback(
    (afterClose) => {
      setVisible(false);
      isClosingRef.current = false;
      onClose?.();
      afterClose?.();
    },
    [onClose]
  );

  const dismiss = useCallback(
    (afterClose) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      backdropOpacity.stopAnimation();
      translateY.stopAnimation();
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 165,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.timing(translateY, {
          toValue: offscreenYRef.current,
          duration: 165,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: false,
        }),
      ]).start(() => finishClose(afterClose));
    },
    [backdropOpacity, translateY, finishClose]
  );

  const finishCloseRef = useRef(finishClose);
  finishCloseRef.current = finishClose;

  const sharedDragHandlers = useRef({
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      backdropOpacity.stopAnimation();
      translateY.stopAnimation();
    },
    onPanResponderMove: (_, gesture) => {
      if (isClosingRef.current) return;
      const nextY = gesture.dy >= 0 ? gesture.dy : gesture.dy * 0.12;
      translateY.setValue(nextY);
      const fade = Math.max(0.1, Math.min(1, 1 - nextY / 320));
      backdropOpacity.setValue(fade);
    },
    onPanResponderRelease: (_, gesture) => {
      if (isClosingRef.current) return;
      if (gesture.dy > DISMISS_DISTANCE || gesture.vy > DISMISS_VELOCITY) {
        isClosingRef.current = true;
        Animated.parallel([
          Animated.timing(translateY, {
            toValue: offscreenYRef.current,
            duration: 160,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.timing(backdropOpacity, {
            toValue: 0,
            duration: 160,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: false,
          }),
        ]).start(() => finishCloseRef.current?.());
      } else {
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            stiffness: 380,
            damping: 30,
            mass: 0.78,
            useNativeDriver: false,
          }),
          Animated.timing(backdropOpacity, {
            toValue: 1,
            duration: 130,
            useNativeDriver: false,
          }),
        ]).start();
      }
    },
    onPanResponderTerminate: () => {
      if (isClosingRef.current) return;
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          stiffness: 380,
          damping: 30,
          mass: 0.78,
          useNativeDriver: false,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 130,
          useNativeDriver: false,
        }),
      ]).start();
    },
  }).current;

  // Single unified responder across the entire modal card (handle, middle info, and buttons).
  // Bubble-phase onStart claims ACTION_DOWN on all non-interactive areas immediately so dragging
  // works from pixel 0 everywhere, while child buttons still receive normal taps.
  // Capture-phase onMove takes over downward swipes even when starting on a button.
  const canDragFromSheet = () =>
    !useScrollWrapperRef.current || scrollOffsetRef.current <= 0;

  const sheetPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => canDragFromSheet(),
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        canDragFromSheet() &&
        gesture.dy > 4 &&
        Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        canDragFromSheet() &&
        gesture.dy > 6 &&
        Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.15,
      ...sharedDragHandlers,
    })
  ).current;

  if (!visible || !liveProduct) return null;

  const stock = Number(liveProduct.stock) || 0;
  const minStock = Number(liveProduct.minStock) || 0;
  const price = Number(liveProduct.price) || 0;
  const productBatches = getProductBatches
    ? getProductBatches(liveProduct.id)
    : [];
  const priceTiers = groupActiveBatchesByPrice(productBatches);
  const stockValue = getProductStockValue
    ? getProductStockValue(liveProduct.id, liveProduct)
    : stock * price;
  const quoteTotal = price * quoteQty;
  const isShort = quoteQty > stock;

  const status = getStockStatus(stock, minStock);
  const showPhoto = Boolean(liveProduct.imageUrl) && !imgError;
  const iconName = getCategoryIcon(liveProduct.category, categories);
  const tempMeta = getColorTempMeta(liveProduct.colorTemp);
  const glowHex = tempMeta ? tempMeta.glowColor || tempMeta.color : null;

  const statusColor =
    status === 'out'
      ? theme.colors.danger
      : status === 'low'
      ? theme.colors.warning
      : theme.colors.text;

  const handleStepQuote = (delta) => {
    Haptics.selectionAsync().catch(() => {});
    setQuoteQty((prev) => Math.max(1, Math.min(999, prev + delta)));
  };

  const handleShareQuote = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const customerPrice = applyQuoteMarkup(price);
    const specParts = [
      liveProduct.wattage,
      tempMeta
        ? tempMeta.tone
          ? `${tempMeta.label} (${tempMeta.tone})`
          : tempMeta.label
        : '',
      liveProduct.finish,
    ].filter(Boolean);

    const lines = [
      liveProduct.name,
      `SKU: ${liveProduct.sku}`,
      `Price: ${formatMoney(customerPrice)}`,
      specParts.length > 0 ? `Specs: ${specParts.join(' · ')}` : null,
    ].filter(Boolean);

    try {
      await Share.share({
        title: `${liveProduct.name}`,
        message: lines.join('\n'),
      });
    } catch (err) {
      console.warn('Share quote failed:', err?.message);
      showToast({ message: 'Could not open share sheet.', tone: 'danger' });
    }
  };

  const hasSpecs = Boolean(
    liveProduct.wattage || tempMeta || liveProduct.finish
  );

  const cardInner = (
    <>
      {/* Hero photo / Kelvin glow banner */}
      <View
        style={[
          styles.banner,
          showPhoto && styles.bannerPhoto,
          status === 'out' && !showPhoto && styles.bannerOut,
        ]}
      >
        {showPhoto ? (
          <Image
            source={{ uri: liveProduct.imageUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setImgError(true)}
            accessibilityLabel={`${liveProduct.name} photo`}
          />
        ) : (
          <>
            {glowHex ? (
              <LinearGradient
                pointerEvents="none"
                colors={[
                  hexToRgba(glowHex, 0),
                  hexToRgba(glowHex, theme.isDark ? 0.28 : 0.22),
                ]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <Ionicons
              name={iconName}
              size={36}
              color={
                status === 'out'
                  ? theme.colors.danger
                  : theme.colors.textSecondary
              }
            />
          </>
        )}

        {glowHex ? (
          <View
            pointerEvents="none"
            style={[styles.kelvinBar, { backgroundColor: glowHex }]}
          />
        ) : null}

        {status !== 'in' ? (
          <View
            style={[
              styles.statusCorner,
              showPhoto && styles.statusCornerOnPhoto,
            ]}
          >
            <View
              style={[styles.statusDot, { backgroundColor: statusColor }]}
            />
            <Text style={[styles.statusLabel, { color: statusColor }]}>
              {status === 'out' ? 'Out of stock' : 'Low stock'}
            </Text>
          </View>
        ) : null}

        <TouchableOpacity
          onPress={() => dismiss()}
          style={styles.closeBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Close product details"
        >
          <Ionicons
            name="close"
            size={17}
            color={theme.colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* Title & SKU */}
      <View style={styles.titleBlock}>
        <Text style={styles.name}>{liveProduct.name}</Text>
        <Text style={styles.subtitle}>
          {liveProduct.category || 'Uncategorized'} ·{' '}
          <Text style={theme.tabular}>{liveProduct.sku}</Text>
        </Text>
      </View>

      {/* 3 Summary Metrics */}
      <View style={styles.metricsRow}>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Unit price</Text>
          <Text style={[styles.metricValue, theme.tabular]} numberOfLines={1}>
            {formatMoney(price)}
          </Text>
          {liveProduct.previousPrice !== null &&
          liveProduct.previousPrice !== undefined &&
          Number(liveProduct.previousPrice) !== price ? (
            <Text style={[styles.prevPriceText, theme.tabular]} numberOfLines={1}>
              Prev {formatMoney(liveProduct.previousPrice)}
            </Text>
          ) : null}
        </View>

        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>In stock</Text>
          <Text
            style={[
              styles.metricValue,
              theme.tabular,
              status !== 'in' && { color: statusColor },
            ]}
          >
            {stock}{' '}
            <Text style={styles.metricSub}>/ {minStock}</Text>
          </Text>
        </View>

        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Stock value</Text>
          <Text style={[styles.metricValue, theme.tabular]} numberOfLines={1}>
            {formatMoney(stockValue)}
          </Text>
        </View>
      </View>

      {/* Internal FIFO Stock Cost Breakdown (only when 2+ active price tiers exist) */}
      {priceTiers.length >= 2 ? (
        <View style={styles.batchCard}>
          <Text style={styles.batchEyebrow}>STOCK COST BREAKDOWN (FIFO)</Text>
          {priceTiers.map((tier, idx) => (
            <View
              key={`${tier.unitCost}-${idx}`}
              style={[
                styles.batchRow,
                idx < priceTiers.length - 1 && styles.batchRowBorder,
              ]}
            >
              <Text style={[styles.batchLabel, theme.tabular]}>
                {tier.qty} {tier.qty === 1 ? 'unit' : 'units'} @{' '}
                {formatMoney(tier.unitCost)}
              </Text>
              <Text style={[styles.batchValue, theme.tabular]}>
                {formatMoney(tier.totalValue)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Optional Stock History Row */}
      {onViewStockHistory ? (
        <TouchableOpacity
          style={styles.historyLinkRow}
          activeOpacity={0.75}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            const target = liveProduct;
            dismiss(() => onViewStockHistory?.(target));
          }}
          accessibilityRole="button"
          accessibilityLabel="View stock history"
        >
          <View style={styles.historyLinkLeft}>
            <Ionicons
              name="time-outline"
              size={15}
              color={theme.colors.textSecondary}
            />
            <Text style={styles.historyLinkText}>Stock history</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={15}
            color={theme.colors.textTertiary}
          />
        </TouchableOpacity>
      ) : null}

      {/* Typographic Spec List */}
      {hasSpecs ? (
        <View style={styles.specSection}>
          {liveProduct.wattage ? (
            <View style={styles.specRow}>
              <Text style={styles.specKey}>Wattage</Text>
              <Text style={[styles.specVal, theme.tabular]}>
                {liveProduct.wattage}
              </Text>
            </View>
          ) : null}

          {tempMeta ? (
            <View style={styles.specRow}>
              <Text style={styles.specKey}>Color temp</Text>
              <View style={styles.tempWrap}>
                <View
                  style={[
                    styles.tempDot,
                    { backgroundColor: tempMeta.color },
                  ]}
                />
                <Text style={[styles.specVal, theme.tabular]}>
                  {tempMeta.label}
                  {tempMeta.tone ? ` · ${tempMeta.tone}` : ''}
                </Text>
              </View>
            </View>
          ) : null}

          {liveProduct.finish ? (
            <View style={styles.specRow}>
              <Text style={styles.specKey}>Finish</Text>
              <Text style={styles.specVal}>{liveProduct.finish}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Inline Quote Calculator */}
      <View style={styles.quoteRow}>
        <View style={styles.quoteMeta}>
          <Text style={styles.quoteLabel}>
            Quote total ({quoteQty} {quoteQty === 1 ? 'unit' : 'units'})
          </Text>
          <Text style={[styles.quoteTotal, theme.tabular]}>
            {formatMoney(quoteTotal)}
            {isShort ? (
              <Text style={styles.quoteWarn}>
                {'  '}· {stock} ready
              </Text>
            ) : null}
          </Text>
        </View>

        <View style={styles.stepper}>
          <TouchableOpacity
            onPress={() => handleStepQuote(-1)}
            disabled={quoteQty <= 1}
            style={[
              styles.stepBtn,
              quoteQty <= 1 && styles.stepBtnDisabled,
            ]}
          >
            <Ionicons
              name="remove"
              size={16}
              color={
                quoteQty <= 1
                  ? theme.colors.textTertiary
                  : theme.colors.text
              }
            />
          </TouchableOpacity>
          <Text style={[styles.qtyVal, theme.tabular]}>{quoteQty}</Text>
          <TouchableOpacity
            onPress={() => handleStepQuote(1)}
            style={styles.stepBtn}
          >
            <Ionicons name="add" size={16} color={theme.colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Primary CTA: Share Quote */}
      <TouchableOpacity
        style={styles.shareBtn}
        activeOpacity={0.84}
        onPress={handleShareQuote}
      >
        <Ionicons
          name="share-outline"
          size={17}
          color={theme.colors.textInverse}
        />
        <Text style={styles.shareBtnText}>Share Quote</Text>
      </TouchableOpacity>

      {/* Secondary Actions */}
      <View style={styles.secondaryRow}>
        {onRecordSale ? (
          <TouchableOpacity
            style={styles.secondaryBtn}
            activeOpacity={0.76}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              const target = liveProduct;
              dismiss(() => onRecordSale?.(target));
            }}
          >
            <Ionicons
              name="receipt-outline"
              size={15}
              color={theme.colors.text}
            />
            <Text style={styles.secondaryText}>Sell</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={styles.secondaryBtn}
          activeOpacity={0.76}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            const target = liveProduct;
            dismiss(() => onAdjustStock?.(target));
          }}
        >
          <Ionicons
            name="options-outline"
            size={15}
            color={theme.colors.text}
          />
          <Text style={styles.secondaryText}>Adjust Stock</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          activeOpacity={0.76}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            const target = liveProduct;
            dismiss(() => onEdit?.(target));
          }}
        >
          <Ionicons
            name="create-outline"
            size={15}
            color={theme.colors.text}
          />
          <Text style={styles.secondaryText}>Edit Details</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  return (
    <PortalOverlay visible={visible} onRequestClose={() => dismiss()}>
      <View style={styles.root}>
        {/* Live-blurred backdrop — tap outside to dismiss */}
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <GlassSurface
            pointerEvents="none"
            intensity={46}
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: theme.colors.sheetBackdropTint },
            ]}
          />
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => dismiss()}
          />
        </Animated.View>

        <Animated.View
          collapsable={false}
          {...sheetPanResponder.panHandlers}
          style={[
            styles.sheet,
            {
              paddingBottom: Math.max(insets.bottom, 16) + 6,
              transform: [{ translateY }],
            },
          ]}
        >
          {/* Real hardware live-blur clipped cleanly inside rounded corners, plain RN tint guaranteed on top */}
          <GlassSurface
            pointerEvents="none"
            intensity={65}
            tintColor={theme.colors.sheetGlass}
            style={styles.sheetGlassFill}
          />

          {/* Visual top drag handle — dragging anywhere on the sheet dismisses */}
          <View collapsable={false} style={styles.handleArea}>
            <View style={styles.handle} />
          </View>

          {useScrollWrapper ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              bounces={false}
              onScroll={(e) => {
                scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
              }}
              scrollEventThrottle={16}
            >
              {cardInner}
            </ScrollView>
          ) : (
            <View collapsable={false}>{cardInner}</View>
          )}
        </Animated.View>
      </View>
    </PortalOverlay>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
    },
    sheet: {
      backgroundColor: theme.colors.sheetGlass,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      paddingHorizontal: theme.spacing.m,
      maxHeight: '90%',
      ...Platform.select({
        ios: {
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: -10 },
          shadowOpacity: theme.colors.shadowOpacity * 0.7,
          shadowRadius: 24,
        },
        android: {
          elevation: 24,
        },
      }),
    },
    sheetGlassFill: {
      ...StyleSheet.absoluteFillObject,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderTopWidth: 1.5,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.sheetTopBorder,
    },
    handleArea: {
      width: '100%',
      paddingTop: 14,
      paddingBottom: 16,
      alignItems: 'center',
      backgroundColor: 'transparent',
    },
    handle: {
      width: 42,
      height: 4.5,
      borderRadius: 3,
      backgroundColor: theme.colors.borderStrong,
    },
    banner: {
      height: 112,
      borderRadius: 16,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      position: 'relative',
      marginBottom: 14,
    },
    bannerPhoto: {
      height: 184,
    },
    bannerOut: {
      backgroundColor: theme.colors.dangerMuted,
      borderColor: theme.colors.dangerBorder,
    },
    kelvinBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 3,
    },
    statusCorner: {
      position: 'absolute',
      top: 10,
      left: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    statusCornerOnPhoto: {
      backgroundColor: theme.colors.surface,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.borderRadius.pill,
      borderWidth: 1,
      borderColor: theme.colors.borderStrong,
    },
    statusDot: {
      width: 6.5,
      height: 6.5,
      borderRadius: 3.5,
    },
    statusLabel: {
      fontSize: 11.5,
      fontFamily: theme.fonts.semibold,
    },
    closeBtn: {
      position: 'absolute',
      top: 9,
      right: 9,
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleBlock: {
      marginBottom: 14,
    },
    name: {
      color: theme.colors.text,
      fontSize: 20,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.4,
      lineHeight: 25,
    },
    subtitle: {
      color: theme.colors.textTertiary,
      fontSize: 12.5,
      fontFamily: theme.fonts.regular,
      marginTop: 3,
    },
    metricsRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 14,
    },
    metricTile: {
      flex: 1,
      backgroundColor: theme.colors.glassInset,
      borderWidth: 1,
      borderColor: theme.colors.glassInsetBorder,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 10,
    },
    metricLabel: {
      color: theme.colors.textTertiary,
      fontSize: 10.5,
      fontFamily: theme.fonts.medium,
      marginBottom: 3,
    },
    metricValue: {
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.bold,
    },
    metricSub: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
    },
    prevPriceText: {
      color: theme.colors.textTertiary,
      fontSize: 10.5,
      fontFamily: theme.fonts.medium,
      marginTop: 2,
    },
    batchCard: {
      backgroundColor: theme.colors.glassInset,
      borderWidth: 1,
      borderColor: theme.colors.glassInsetBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
      marginBottom: 12,
    },
    batchEyebrow: {
      color: theme.colors.textTertiary,
      fontSize: 9.5,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.9,
      marginBottom: 5,
    },
    batchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 3,
    },
    batchRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
      paddingBottom: 5,
      marginBottom: 2,
    },
    batchLabel: {
      color: theme.colors.textSecondary,
      fontSize: 12.5,
      fontFamily: theme.fonts.medium,
    },
    batchValue: {
      color: theme.colors.text,
      fontSize: 12.5,
      fontFamily: theme.fonts.semibold,
    },
    historyLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.glassInset,
      borderWidth: 1,
      borderColor: theme.colors.glassInsetBorder,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 9,
      marginBottom: 12,
    },
    historyLinkLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    historyLinkText: {
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
    },
    specSection: {
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: theme.colors.border,
      paddingVertical: 10,
      marginBottom: 14,
      gap: 8,
    },
    specRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    specKey: {
      color: theme.colors.textTertiary,
      fontSize: 13,
      fontFamily: theme.fonts.regular,
    },
    specVal: {
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
    },
    tempWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    tempDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
      borderWidth: 0.5,
      borderColor: theme.colors.tempDotBorder,
    },
    quoteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.glassInset,
      borderWidth: 1,
      borderColor: theme.colors.glassInsetBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 12,
      gap: 10,
    },
    quoteMeta: {
      flex: 1,
    },
    quoteLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginBottom: 2,
    },
    quoteTotal: {
      color: theme.colors.text,
      fontSize: 15,
      fontFamily: theme.fonts.bold,
    },
    quoteWarn: {
      color: theme.colors.warning,
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 10,
      padding: 2,
    },
    stepBtn: {
      width: 28,
      height: 28,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepBtnDisabled: {
      opacity: 0.35,
    },
    qtyVal: {
      minWidth: 26,
      textAlign: 'center',
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.bold,
    },
    shareBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: theme.colors.primary,
      borderRadius: 12,
      paddingVertical: 13,
      marginBottom: 9,
    },
    shareBtnText: {
      color: theme.colors.textInverse,
      fontSize: 14.5,
      fontFamily: theme.fonts.bold,
    },
    secondaryRow: {
      flexDirection: 'row',
      gap: 8,
    },
    secondaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: theme.colors.glassInset,
      borderWidth: 1,
      borderColor: theme.colors.glassInsetBorder,
      borderRadius: 11,
      paddingVertical: 11,
    },
    secondaryText: {
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
    },
  });

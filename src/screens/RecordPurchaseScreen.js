import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurTargetView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import GlassSurface from '../components/GlassSurface';
import AmbientBackdrop from '../components/AmbientBackdrop';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { useInventory } from '../context/InventoryContext';
import { usePurchases } from '../context/PurchasesContext';
import { useToast } from '../context/ToastContext';
import {
  GST_RATE_PRESETS,
  PAYMENT_MODES,
  PAYMENT_STATUSES,
  round2,
} from '../utils/salesMath';
import { calculatePurchaseTotals } from '../utils/gstReport';
import SlidingSegmentedControl from '../components/SlidingSegmentedControl';

const DISCOUNT_SEGMENTS = [
  { key: 'flat', label: 'Flat' },
  { key: 'percent', label: '%' },
];

const PAYMENT_MODE_SEGMENTS = PAYMENT_MODES.map((m) => ({ key: m, label: m }));
const PAYMENT_STATUS_SEGMENTS = PAYMENT_STATUSES.map((s) => ({ key: s, label: s }));

function toDateInputString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateInput(str) {
  const match = String(str || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const dt = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12,
    0,
    0,
    0
  );
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== Number(match[1]) ||
    dt.getMonth() !== Number(match[2]) - 1 ||
    dt.getDate() !== Number(match[3])
  ) {
    return null;
  }
  return dt;
}

function createPurchaseLine(product) {
  const cost = Math.max(0, round2(product.price));
  return {
    productId: product.id,
    productName: product.name,
    sku: product.sku || '',
    category: product.category || '',
    qty: 1,
    currentProductPrice: cost,
    unitCost: cost,
    costDraft: String(cost),
  };
}

export default function RecordPurchaseScreen({ navigation, route }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { formatMoney } = useSettings();
  const { products } = useInventory();
  const { recordPurchase } = usePurchases();
  const { showToast } = useToast();

  const initialProduct = route?.params?.initialProduct || null;

  const [cart, setCart] = useState(() =>
    initialProduct ? [createPurchaseLine(initialProduct)] : []
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [billDateInput, setBillDateInput] = useState(() =>
    toDateInputString(new Date())
  );
  const [supplierBillNumber, setSupplierBillNumber] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [supplierGstin, setSupplierGstin] = useState('');
  const [note, setNote] = useState('');
  const [discountType, setDiscountType] = useState('flat');
  const [discountInput, setDiscountInput] = useState('');
  const [gstEnabled, setGstEnabled] = useState(true);
  const [gstRate, setGstRate] = useState(18);
  const [gstInclusive, setGstInclusive] = useState(false);
  const [isInterstate, setIsInterstate] = useState(false);
  const [paymentMode, setPaymentMode] = useState('Bank');
  const [paymentStatus, setPaymentStatus] = useState('Paid');
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Record Purchase',
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Close record purchase"
        >
          <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, styles.headerBtn, theme.colors.textSecondary]);

  const pickerResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!q) return cart.length === 0;
      return (
        p.name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
      );
    });
    return q ? list.slice(0, 8) : list.slice(0, 5);
  }, [products, searchQuery, cart.length]);

  const totals = useMemo(
    () =>
      calculatePurchaseTotals({
        items: cart,
        discountType,
        discountValue: parseFloat(discountInput) || 0,
        gstEnabled,
        gstRate,
        gstInclusive,
        isInterstate,
      }),
    [cart, discountType, discountInput, gstEnabled, gstRate, gstInclusive, isInterstate]
  );

  const handleAddProduct = (product) => {
    Haptics.selectionAsync().catch(() => {});
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === product.id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [...prev, createPurchaseLine(product)];
    });
    setSearchQuery('');
  };

  const handleStepQty = (productId, delta) => {
    Haptics.selectionAsync().catch(() => {});
    setCart((prev) =>
      prev.map((l) =>
        l.productId === productId
          ? { ...l, qty: Math.max(1, l.qty + delta) }
          : l
      )
    );
  };

  const handleChangeCost = (productId, text) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    setCart((prev) =>
      prev.map((l) =>
        l.productId === productId
          ? {
              ...l,
              costDraft: cleaned,
              unitCost: Number.isNaN(parsed) ? 0 : parsed,
            }
          : l
      )
    );
  };

  const handleRemoveLine = (productId) => {
    Haptics.selectionAsync().catch(() => {});
    setCart((prev) => prev.filter((l) => l.productId !== productId));
  };

  const setQuickDate = (daysAgo) => {
    Haptics.selectionAsync().catch(() => {});
    const dt = new Date();
    dt.setDate(dt.getDate() - daysAgo);
    setBillDateInput(toDateInputString(dt));
  };

  const handleSave = async () => {
    if (cart.length === 0 || saving) return;
    const parsedDate = parseDateInput(billDateInput);
    if (!parsedDate) {
      Alert.alert(
        'Invalid bill date',
        'Please enter the bill date as YYYY-MM-DD (for example, 2027-01-15).'
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await recordPurchase({
        items: cart,
        purchasedAt: parsedDate.toISOString(),
        supplierBillNumber,
        supplierName,
        supplierPhone,
        supplierGstin,
        note,
        discountType,
        discountValue: parseFloat(discountInput) || 0,
        gstEnabled,
        gstRate,
        gstInclusive,
        isInterstate,
        paymentMode,
        paymentStatus,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      showToast({
        message: `Saved ${saved.purchaseNumber} · ${formatMoney(saved.grandTotal)}`,
        tone: 'success',
      });
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Could not save purchase',
        err?.message || 'Please check your connection and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const switchTrackOff = theme.isDark ? '#27272A' : '#D6D3CD';
  const scrollBlurRef = useRef(null);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <BlurTargetView ref={scrollBlurRef} style={styles.root}>
        <AmbientBackdrop />
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        <Text style={styles.sectionLabel}>ADD PURCHASED FIXTURES</Text>
        <View style={styles.searchBox}>
          <Ionicons
            name="search-outline"
            size={16}
            color={theme.colors.textTertiary}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search fixture name, SKU, or category..."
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

        {pickerResults.length > 0 ? (
          <View style={styles.pickerCard}>
            {pickerResults.map((p, idx) => (
              <TouchableOpacity
                key={p.id}
                style={[
                  styles.pickerRow,
                  idx < pickerResults.length - 1 && styles.rowBorder,
                ]}
                onPress={() => handleAddProduct(p)}
                activeOpacity={0.72}
              >
                <View style={styles.pickerMeta}>
                  <Text style={styles.pickerName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={[styles.pickerSub, theme.tabular]}>
                    {p.sku} · Stock {p.stock} · Cost {formatMoney(p.price)}
                  </Text>
                </View>
                <Ionicons
                  name="add-circle-outline"
                  size={20}
                  color={theme.colors.primary}
                />
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {cart.length > 0 ? (
          <>
            <Text style={styles.sectionLabel}>
              BILL ITEMS ({cart.length})
            </Text>
            <View style={styles.card}>
              {cart.map((line, idx) => {
                const changed =
                  round2(line.unitCost) !== round2(line.currentProductPrice);
                return (
                  <View
                    key={line.productId}
                    style={[
                      styles.cartItem,
                      idx < cart.length - 1 && styles.rowBorder,
                    ]}
                  >
                    <View style={styles.cartHeader}>
                      <View style={styles.cartTitleWrap}>
                        <Text style={styles.cartName} numberOfLines={1}>
                          {line.productName}
                        </Text>
                        <Text style={[styles.cartSku, theme.tabular]}>
                          {line.sku} · Current cost {formatMoney(line.currentProductPrice)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleRemoveLine(line.productId)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color={theme.colors.textTertiary}
                        />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.cartControls}>
                      <View style={styles.stepper}>
                        <TouchableOpacity
                          onPress={() => handleStepQty(line.productId, -1)}
                          style={styles.stepBtn}
                        >
                          <Ionicons
                            name="remove"
                            size={15}
                            color={theme.colors.text}
                          />
                        </TouchableOpacity>
                        <Text style={[styles.qtyVal, theme.tabular]}>
                          {line.qty}
                        </Text>
                        <TouchableOpacity
                          onPress={() => handleStepQty(line.productId, 1)}
                          style={styles.stepBtn}
                        >
                          <Ionicons
                            name="add"
                            size={15}
                            color={theme.colors.text}
                          />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.rateWrap}>
                        <Text style={styles.rateLabel}>Unit cost</Text>
                        <TextInput
                          style={[styles.rateInput, theme.tabular]}
                          value={line.costDraft}
                          onChangeText={(t) =>
                            handleChangeCost(line.productId, t)
                          }
                          keyboardType="decimal-pad"
                        />
                      </View>

                      <Text style={[styles.lineTotal, theme.tabular]}>
                        {formatMoney(round2(line.qty * line.unitCost))}
                      </Text>
                    </View>

                    {changed ? (
                      <Text style={styles.priceChangeNote}>
                        Updates catalog cost to {formatMoney(line.unitCost)}{' '}
                        (keeps {formatMoney(line.currentProductPrice)} as previous price)
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </>
        ) : null}

        {/* Supplier & Bill Date */}
        <Text style={styles.sectionLabel}>SUPPLIER &amp; BILL DETAILS</Text>
        <View style={styles.cardPadded}>
          <Text style={styles.fieldLabel}>Bill Date (YYYY-MM-DD)</Text>
          <View style={styles.dateRow}>
            <TextInput
              style={[styles.input, styles.dateInput, theme.tabular]}
              value={billDateInput}
              onChangeText={setBillDateInput}
              placeholder="2027-01-15"
              placeholderTextColor={theme.colors.textTertiary}
              autoCorrect={false}
            />
            <TouchableOpacity
              style={styles.dateChip}
              onPress={() => setQuickDate(0)}
            >
              <Text style={styles.dateChipText}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dateChip}
              onPress={() => setQuickDate(1)}
            >
              <Text style={styles.dateChipText}>Yesterday</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.fieldLabel}>Supplier Bill / Invoice #</Text>
          <TextInput
            style={styles.input}
            value={supplierBillNumber}
            onChangeText={setSupplierBillNumber}
            placeholder="e.g. INV/2026-27/418"
            placeholderTextColor={theme.colors.textTertiary}
          />

          <Text style={styles.fieldLabel}>Supplier Name</Text>
          <TextInput
            style={styles.input}
            value={supplierName}
            onChangeText={setSupplierName}
            placeholder="Distributor or factory name"
            placeholderTextColor={theme.colors.textTertiary}
          />

          <Text style={styles.fieldLabel}>Supplier GSTIN (optional)</Text>
          <TextInput
            style={styles.input}
            value={supplierGstin}
            onChangeText={setSupplierGstin}
            placeholder="e.g. 09AABCU9603R1ZM"
            placeholderTextColor={theme.colors.textTertiary}
            autoCapitalize="characters"
            autoCorrect={false}
          />

          <Text style={styles.fieldLabel}>Supplier Phone (optional)</Text>
          <TextInput
            style={styles.input}
            value={supplierPhone}
            onChangeText={setSupplierPhone}
            placeholder="+91 ..."
            placeholderTextColor={theme.colors.textTertiary}
            keyboardType="phone-pad"
          />

          <Text style={styles.fieldLabel}>Note (optional)</Text>
          <TextInput
            style={styles.input}
            value={note}
            onChangeText={setNote}
            placeholder="Transport details, batch #, remarks"
            placeholderTextColor={theme.colors.textTertiary}
          />
        </View>

        {/* Discount & Input GST */}
        <Text style={styles.sectionLabel}>DISCOUNT &amp; INPUT GST (ITC)</Text>
        <View style={styles.cardPadded}>
          <View style={styles.discountRow}>
            <View style={{ flex: 1 }}>
              <SlidingSegmentedControl
                segments={DISCOUNT_SEGMENTS}
                selectedKey={discountType}
                onSelect={setDiscountType}
              />
            </View>
            <TextInput
              style={[styles.input, styles.discountInput, theme.tabular]}
              value={discountInput}
              onChangeText={(t) =>
                setDiscountInput(t.replace(/[^0-9.]/g, ''))
              }
              placeholder={discountType === 'percent' ? '0%' : '0'}
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="decimal-pad"
            />
          </View>

          <View style={styles.switchRow}>
            <View>
              <Text style={styles.switchTitle}>GST Bill (Input Tax Credit)</Text>
              <Text style={styles.switchSub}>
                Included in quarterly ITC offset against Output GST
              </Text>
            </View>
            <Switch
              value={gstEnabled}
              onValueChange={setGstEnabled}
              trackColor={{ false: switchTrackOff, true: theme.colors.primary }}
              thumbColor={theme.colors.textInverse}
              accessibilityLabel="Toggle GST on purchase"
            />
          </View>

          {gstEnabled ? (
            <>
              <View style={styles.rateChipRow}>
                {GST_RATE_PRESETS.map((rate) => {
                  const active = gstRate === rate;
                  return (
                    <TouchableOpacity
                      key={rate}
                      style={[
                        styles.rateChip,
                        active && styles.rateChipActive,
                      ]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setGstRate(rate);
                      }}
                    >
                      <Text
                        style={[
                          styles.rateChipText,
                          theme.tabular,
                          active && styles.rateChipTextActive,
                        ]}
                      >
                        {rate}%
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.switchRow}>
                <View>
                  <Text style={styles.switchTitle}>Prices include GST</Text>
                  <Text style={styles.switchSub}>
                    {gstInclusive
                      ? 'Inclusive — GST back-calculated from entered cost'
                      : 'Exclusive — GST added on top of entered cost'}
                  </Text>
                </View>
                <Switch
                  value={gstInclusive}
                  onValueChange={setGstInclusive}
                  trackColor={{
                    false: switchTrackOff,
                    true: theme.colors.primary,
                  }}
                  thumbColor={theme.colors.textInverse}
                  accessibilityLabel="Toggle GST-inclusive purchase prices"
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchTitle}>Inter-state (IGST)</Text>
                <Switch
                  value={isInterstate}
                  onValueChange={setIsInterstate}
                  trackColor={{
                    false: switchTrackOff,
                    true: theme.colors.primary,
                  }}
                  thumbColor={theme.colors.textInverse}
                  accessibilityLabel="Toggle inter-state IGST on purchase"
                />
              </View>
            </>
          ) : null}
        </View>

        {/* Payment */}
        <Text style={styles.sectionLabel}>PAYMENT</Text>
        <View style={styles.cardPadded}>
          <SlidingSegmentedControl
            segments={PAYMENT_MODE_SEGMENTS}
            selectedKey={paymentMode}
            onSelect={setPaymentMode}
          />
          <View style={{ height: 10 }} />
          <SlidingSegmentedControl
            segments={PAYMENT_STATUS_SEGMENTS}
            selectedKey={paymentStatus}
            onSelect={setPaymentStatus}
          />
        </View>

        {/* Live Totals */}
        <View style={styles.totalsCard}>
          <View style={styles.totLine}>
            <Text style={styles.totLabel}>Subtotal</Text>
            <Text style={[styles.totVal, theme.tabular]}>
              {formatMoney(totals.subtotal)}
            </Text>
          </View>
          {totals.discountAmount > 0 ? (
            <View style={styles.totLine}>
              <Text style={styles.totLabel}>Discount</Text>
              <Text style={[styles.totVal, theme.tabular]}>
                −{formatMoney(totals.discountAmount)}
              </Text>
            </View>
          ) : null}
          {totals.gstEnabled ? (
            <>
              <View style={styles.totLine}>
                <Text style={styles.totLabel}>Taxable Value</Text>
                <Text style={[styles.totVal, theme.tabular]}>
                  {formatMoney(totals.taxableAmount)}
                </Text>
              </View>
              <View style={styles.totLine}>
                <Text style={styles.totLabel}>
                  Input GST ({totals.gstRate}%{' '}
                  {totals.isInterstate ? 'IGST' : 'CGST+SGST'})
                </Text>
                <Text
                  style={[
                    styles.totVal,
                    theme.tabular,
                    { color: theme.colors.success },
                  ]}
                >
                  {formatMoney(totals.gstAmount)}
                </Text>
              </View>
            </>
          ) : null}
          <View style={styles.totDivider} />
          <View style={styles.totLine}>
            <Text style={styles.grandLabel}>Total Bill</Text>
            <Text style={[styles.grandVal, theme.tabular]}>
              {formatMoney(totals.grandTotal)}
            </Text>
          </View>
        </View>
      </ScrollView>
      </BlurTargetView>

      <GlassSurface
        blurTarget={scrollBlurRef}
        intensity={44}
        tintColor={theme.colors.footerGlass}
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 14) },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.saveBtn,
            (cart.length === 0 || saving) && styles.saveBtnDisabled,
          ]}
          disabled={cart.length === 0 || saving}
          onPress={handleSave}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator size="small" color={theme.colors.textInverse} />
          ) : (
            <Text style={styles.saveBtnText}>Save Purchase Bill</Text>
          )}
        </TouchableOpacity>
      </GlassSurface>
    </KeyboardAvoidingView>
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
    container: {
      flex: 1,
    },
    content: {
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.m,
      paddingBottom: 24,
    },
    sectionLabel: {
      color: theme.colors.textTertiary,
      fontSize: 10.5,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 1,
      marginBottom: 8,
      marginTop: 14,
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
      marginBottom: 8,
    },
    searchInput: {
      flex: 1,
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.regular,
      paddingVertical: 10,
    },
    pickerCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginBottom: 6,
      overflow: 'hidden',
    },
    pickerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 10,
    },
    pickerMeta: {
      flex: 1,
      minWidth: 0,
    },
    pickerName: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    pickerSub: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 1,
    },
    rowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    card: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      overflow: 'hidden',
    },
    cardPadded: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: 12,
      gap: 8,
    },
    cartItem: {
      padding: 12,
      gap: 9,
    },
    cartHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 8,
    },
    cartTitleWrap: {
      flex: 1,
    },
    cartName: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    cartSku: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 1,
    },
    cartControls: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: 2,
    },
    stepBtn: {
      width: 28,
      height: 28,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    qtyVal: {
      minWidth: 26,
      textAlign: 'center',
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.bold,
    },
    rateWrap: {
      flex: 1,
      alignItems: 'flex-end',
    },
    rateLabel: {
      color: theme.colors.textTertiary,
      fontSize: 9.5,
      fontFamily: theme.fonts.medium,
      marginBottom: 2,
    },
    rateInput: {
      minWidth: 84,
      textAlign: 'right',
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 8,
      paddingVertical: 5,
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
    },
    lineTotal: {
      minWidth: 74,
      textAlign: 'right',
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.bold,
    },
    priceChangeNote: {
      color: theme.colors.warning,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
    },
    fieldLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginTop: 2,
    },
    input: {
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 11,
      paddingVertical: 9,
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.regular,
    },
    dateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    dateInput: {
      flex: 1,
    },
    dateChip: {
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    dateChipText: {
      color: theme.colors.textSecondary,
      fontSize: 11.5,
      fontFamily: theme.fonts.semibold,
    },
    discountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    discountInput: {
      width: 96,
      textAlign: 'right',
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 4,
      gap: 10,
    },
    switchTitle: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    switchSub: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 1,
    },
    rateChipRow: {
      flexDirection: 'row',
      gap: 6,
      marginTop: 2,
    },
    rateChip: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 7,
      borderRadius: theme.borderRadius.s,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    rateChipActive: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    rateChipText: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
    },
    rateChipTextActive: {
      color: theme.colors.textInverse,
    },
    totalsCard: {
      marginTop: 14,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: theme.spacing.m,
      gap: 6,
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
      fontSize: 13,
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
      fontSize: 17,
      fontFamily: theme.fonts.bold,
    },
    footer: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.glassBorder,
      paddingHorizontal: theme.spacing.m,
      paddingTop: 12,
    },
    saveBtn: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveBtnDisabled: {
      opacity: 0.45,
    },
    saveBtnText: {
      color: theme.colors.textInverse,
      fontSize: 15,
      fontFamily: theme.fonts.bold,
    },
  });

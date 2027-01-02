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
import { useSales } from '../context/SalesContext';
import { useToast } from '../context/ToastContext';
import {
  GST_RATE_PRESETS,
  PAYMENT_MODES,
  PAYMENT_STATUSES,
  buildSpecsSummary,
  calculateSaleTotals,
} from '../utils/salesMath';
import { exportInvoicePdf } from '../utils/invoicePdf';
import SlidingSegmentedControl from '../components/SlidingSegmentedControl';

const DISCOUNT_SEGMENTS = [
  { key: 'flat', label: 'Flat' },
  { key: 'percent', label: '%' },
];

const PAYMENT_MODE_SEGMENTS = PAYMENT_MODES.map((m) => ({ key: m, label: m }));
const PAYMENT_STATUS_SEGMENTS = PAYMENT_STATUSES.map((s) => ({ key: s, label: s }));

function createCartLine(product, applyQuoteMarkup) {
  const markedUp = applyQuoteMarkup(product.price);
  return {
    productId: product.id,
    productName: product.name,
    sku: product.sku || '',
    category: product.category || '',
    specs: buildSpecsSummary(product),
    qty: 1,
    costPrice: Number(product.price) || 0,
    soldPrice: markedUp,
    priceDraft: String(markedUp),
  };
}

export default function RecordSaleScreen({ navigation, route }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { currency, applyQuoteMarkup, businessProfile, formatMoney } = useSettings();
  const { products } = useInventory();
  const { recordSale } = useSales();
  const { showToast } = useToast();

  const initialProduct = route?.params?.initialProduct || null;

  const [cart, setCart] = useState(() =>
    initialProduct ? [createCartLine(initialProduct, applyQuoteMarkup)] : []
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [discountType, setDiscountType] = useState('flat');
  const [discountInput, setDiscountInput] = useState('');
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstRate, setGstRate] = useState(18);
  const [gstInclusive, setGstInclusive] = useState(true);
  const [isInterstate, setIsInterstate] = useState(false);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [paymentStatus, setPaymentStatus] = useState('Paid');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Record Sale',
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Close record sale"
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
      calculateSaleTotals({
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

  const backorderItems = useMemo(() => {
    const qtyByProduct = new Map();
    cart.forEach((line) => {
      qtyByProduct.set(
        line.productId,
        (qtyByProduct.get(line.productId) || 0) + (Number(line.qty) || 0)
      );
    });
    const short = [];
    qtyByProduct.forEach((requested, productId) => {
      const p = products.find((item) => item.id === productId);
      const available = Math.max(0, Number(p?.stock) || 0);
      if (p && requested > available) {
        short.push(`${p.name} (${requested} sold, ${available} in stock)`);
      }
    });
    return short;
  }, [cart, products]);

  const handleAddProduct = (product) => {
    Haptics.selectionAsync().catch(() => {});
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === product.id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [...prev, createCartLine(product, applyQuoteMarkup)];
    });
    setSearchQuery('');
  };

  const handleStepQty = (productId, delta) => {
    Haptics.selectionAsync().catch(() => {});
    setCart((prev) =>
      prev.map((line) =>
        line.productId === productId
          ? { ...line, qty: Math.max(1, line.qty + delta) }
          : line
      )
    );
  };

  const handleChangeRate = (productId, text) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    setCart((prev) =>
      prev.map((line) =>
        line.productId === productId
          ? {
              ...line,
              priceDraft: cleaned,
              soldPrice: Number.isNaN(parsed) ? 0 : parsed,
            }
          : line
      )
    );
  };

  const handleRemoveLine = (productId) => {
    Haptics.selectionAsync().catch(() => {});
    setCart((prev) => prev.filter((l) => l.productId !== productId));
  };

  const commitSale = async (sharePdf) => {
    setSaving(true);
    try {
      const saved = await recordSale({
        items: cart,
        discountType,
        discountValue: parseFloat(discountInput) || 0,
        gstEnabled,
        gstRate,
        gstInclusive,
        isInterstate,
        customerName,
        customerPhone,
        customerAddress,
        customerGstin,
        note,
        paymentMode,
        paymentStatus,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );

      if (sharePdf) {
        try {
          await exportInvoicePdf({
            sale: saved,
            currency,
            businessProfile,
          });
        } catch (pdfErr) {
          console.warn('Invoice PDF share failed:', pdfErr?.message);
          showToast({
            message: `Saved ${saved.invoiceNumber}, but PDF share failed.`,
            tone: 'danger',
          });
          navigation.goBack();
          return;
        }
      }

      showToast({
        message: `Recorded ${saved.invoiceNumber} · ${formatMoney(saved.grandTotal)}`,
        tone: 'success',
      });
      navigation.goBack();
    } catch (err) {
      Alert.alert(
        'Could not save sale',
        err?.message || 'Please check your connection and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (sharePdf) => {
    if (cart.length === 0 || saving) return;
    if (backorderItems.length > 0) {
      Alert.alert(
        'Backorder confirmation',
        `Selling more than current stock for:\n• ${backorderItems.join('\n• ')}\n\nStock will clamp at 0 and mark these as sold on order.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Confirm & Record',
            onPress: () => commitSale(sharePdf),
          },
        ]
      );
      return;
    }
    commitSale(sharePdf);
  };

  const switchTrackOff = theme.isDark ? '#27272A' : '#D6D3CD';
  const switchThumbOn = theme.colors.textInverse;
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
        {/* Add Fixtures */}
        <Text style={styles.sectionLabel}>ADD FIXTURES</Text>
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
            {pickerResults.map((p, idx) => {
              const inCart = cart.some((l) => l.productId === p.id);
              const isOut = (Number(p.stock) || 0) <= 0;
              return (
                <View key={p.id}>
                  <TouchableOpacity
                    style={styles.pickerRow}
                    activeOpacity={0.72}
                    onPress={() => handleAddProduct(p)}
                  >
                    <View style={styles.pickerMeta}>
                      <Text style={styles.pickerName} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Text style={[styles.pickerSub, theme.tabular]}>
                        {p.sku} ·{' '}
                        <Text style={isOut ? styles.oosText : undefined}>
                          {isOut ? 'Out of stock' : `${p.stock} in stock`}
                        </Text>
                      </Text>
                    </View>
                    <Text style={[styles.pickerPrice, theme.tabular]}>
                      {formatMoney(applyQuoteMarkup(p.price))}
                    </Text>
                    <Ionicons
                      name={inCart ? 'add-circle' : 'add-circle-outline'}
                      size={20}
                      color={theme.colors.primary}
                    />
                  </TouchableOpacity>
                  {idx < pickerResults.length - 1 ? (
                    <View style={styles.divider} />
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Cart Lines */}
        <Text style={[styles.sectionLabel, theme.tabular]}>
          BILL ITEMS ({cart.length})
        </Text>
        <View style={styles.card}>
          {cart.length === 0 ? (
            <View style={styles.emptyCart}>
              <Text style={styles.emptyText}>
                Search and tap a fixture above to add it to this bill.
              </Text>
            </View>
          ) : (
            cart.map((line, idx) => {
              const product = products.find((p) => p.id === line.productId);
              const available = Math.max(0, Number(product?.stock) || 0);
              const isShort = line.qty > available;
              const computedLine = totals.items[idx];
              return (
                <View key={line.productId}>
                  <View style={styles.cartRow}>
                    <View style={styles.cartTop}>
                      <View style={styles.cartMeta}>
                        <Text style={styles.cartName} numberOfLines={1}>
                          {line.productName}
                        </Text>
                        <Text style={[styles.cartSku, theme.tabular]}>
                          {line.sku}
                          {isShort ? (
                            <Text style={styles.shortWarn}>
                              {' '}
                              · Only {available} in stock (backorder)
                            </Text>
                          ) : null}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => handleRemoveLine(line.productId)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel={`Remove ${line.productName}`}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color={theme.colors.danger}
                        />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.cartControls}>
                      <View style={styles.stepper}>
                        <TouchableOpacity
                          onPress={() => handleStepQty(line.productId, -1)}
                          disabled={line.qty <= 1}
                          style={[
                            styles.stepBtn,
                            line.qty <= 1 && styles.stepBtnDisabled,
                          ]}
                        >
                          <Ionicons
                            name="remove"
                            size={14}
                            color={theme.colors.text}
                          />
                        </TouchableOpacity>
                        <Text style={[styles.qtyText, theme.tabular]}>
                          {line.qty}
                        </Text>
                        <TouchableOpacity
                          onPress={() => handleStepQty(line.productId, 1)}
                          style={styles.stepBtn}
                        >
                          <Ionicons
                            name="add"
                            size={14}
                            color={theme.colors.text}
                          />
                        </TouchableOpacity>
                      </View>

                      <View style={styles.rateWrap}>
                        <Text style={styles.ratePrefix}>{currency}</Text>
                        <TextInput
                          style={[styles.rateInput, theme.tabular]}
                          value={line.priceDraft}
                          onChangeText={(text) =>
                            handleChangeRate(line.productId, text)
                          }
                          keyboardType="decimal-pad"
                          selectTextOnFocus
                          accessibilityLabel={`Rate for ${line.productName}`}
                        />
                      </View>

                      <Text style={[styles.lineTotal, theme.tabular]}>
                        {formatMoney(computedLine?.lineTotal || 0)}
                      </Text>
                    </View>
                  </View>
                  {idx < cart.length - 1 ? <View style={styles.divider} /> : null}
                </View>
              );
            })
          )}
        </View>

        {/* Discount & GST */}
        <Text style={styles.sectionLabel}>DISCOUNT &amp; GST</Text>
        <View style={styles.card}>
          <View style={styles.block}>
            <View style={styles.discountTop}>
              <Text style={styles.rowTitle}>Discount</Text>
              <View style={styles.discountSegWrap}>
                <SlidingSegmentedControl
                  segments={DISCOUNT_SEGMENTS}
                  selectedKey={discountType}
                  onSelect={setDiscountType}
                />
              </View>
            </View>
            <View style={styles.discountInputRow}>
              <Text style={styles.ratePrefix}>
                {discountType === 'percent' ? '%' : currency}
              </Text>
              <TextInput
                style={[styles.fieldInput, theme.tabular]}
                value={discountInput}
                onChangeText={(t) =>
                  setDiscountInput(t.replace(/[^0-9.]/g, ''))
                }
                placeholder="0"
                placeholderTextColor={theme.colors.textTertiary}
                keyboardType="decimal-pad"
                accessibilityLabel="Discount value"
              />
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.rowMeta}>
              <Text style={styles.rowTitle}>GST Billing</Text>
              <Text style={styles.rowSubtitle}>
                {gstEnabled
                  ? isInterstate
                    ? `IGST ${gstRate}% (inter-state)`
                    : `CGST ${gstRate / 2}% + SGST ${gstRate / 2}%`
                  : 'Off — simple customer bill'}
              </Text>
            </View>
            <Switch
              value={gstEnabled}
              onValueChange={(v) => {
                Haptics.selectionAsync().catch(() => {});
                setGstEnabled(v);
              }}
              trackColor={{ false: switchTrackOff, true: theme.colors.primary }}
              thumbColor={gstEnabled ? switchThumbOn : '#FFFFFF'}
              accessibilityLabel="Toggle GST billing"
            />
          </View>

          {gstEnabled ? (
            <>
              <View style={styles.divider} />
              <View style={styles.block}>
                <Text style={styles.fieldLabel}>GST Rate</Text>
                <View style={styles.chipRow}>
                  {GST_RATE_PRESETS.map((rate) => {
                    const active = gstRate === rate;
                    return (
                      <TouchableOpacity
                        key={rate}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setGstRate(rate);
                        }}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            theme.tabular,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {rate}%
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.row}>
                <View style={styles.rowMeta}>
                  <Text style={styles.rowTitle}>Prices include GST</Text>
                  <Text style={styles.rowSubtitle}>
                    {gstInclusive
                      ? 'Inclusive — GST back-calculated from entered price'
                      : 'Exclusive — GST added on top of entered price'}
                  </Text>
                </View>
                <Switch
                  value={gstInclusive}
                  onValueChange={(v) => {
                    Haptics.selectionAsync().catch(() => {});
                    setGstInclusive(v);
                  }}
                  trackColor={{
                    false: switchTrackOff,
                    true: theme.colors.primary,
                  }}
                  thumbColor={gstInclusive ? switchThumbOn : '#FFFFFF'}
                  accessibilityLabel="Toggle GST-inclusive prices"
                />
              </View>
              <View style={styles.divider} />
              <View style={styles.row}>
                <View style={styles.rowMeta}>
                  <Text style={styles.rowTitle}>Inter-state (IGST)</Text>
                  <Text style={styles.rowSubtitle}>
                    Off splits evenly into CGST + SGST
                  </Text>
                </View>
                <Switch
                  value={isInterstate}
                  onValueChange={(v) => {
                    Haptics.selectionAsync().catch(() => {});
                    setIsInterstate(v);
                  }}
                  trackColor={{
                    false: switchTrackOff,
                    true: theme.colors.primary,
                  }}
                  thumbColor={isInterstate ? switchThumbOn : '#FFFFFF'}
                  accessibilityLabel="Toggle inter-state IGST"
                />
              </View>
            </>
          ) : null}
        </View>

        {/* Payment */}
        <Text style={styles.sectionLabel}>PAYMENT</Text>
        <View style={styles.card}>
          <View style={styles.block}>
            <Text style={styles.fieldLabel}>Mode</Text>
            <SlidingSegmentedControl
              segments={PAYMENT_MODE_SEGMENTS}
              selectedKey={paymentMode}
              onSelect={setPaymentMode}
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.block}>
            <Text style={styles.fieldLabel}>Status</Text>
            <SlidingSegmentedControl
              segments={PAYMENT_STATUS_SEGMENTS}
              selectedKey={paymentStatus}
              onSelect={setPaymentStatus}
            />
          </View>
        </View>

        {/* Customer (Optional) */}
        <Text style={styles.sectionLabel}>CUSTOMER (OPTIONAL)</Text>
        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Customer Name</Text>
            <TextInput
              style={styles.fieldInput}
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Walk-in Customer"
              placeholderTextColor={theme.colors.textTertiary}
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Phone / WhatsApp</Text>
            <TextInput
              style={[styles.fieldInput, theme.tabular]}
              value={customerPhone}
              onChangeText={setCustomerPhone}
              placeholder="e.g. +91 98765 43210"
              placeholderTextColor={theme.colors.textTertiary}
              keyboardType="phone-pad"
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Address</Text>
            <TextInput
              style={styles.fieldInput}
              value={customerAddress}
              onChangeText={setCustomerAddress}
              placeholder="Optional delivery or billing address"
              placeholderTextColor={theme.colors.textTertiary}
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Customer GSTIN</Text>
            <TextInput
              style={[styles.fieldInput, theme.tabular]}
              value={customerGstin}
              onChangeText={setCustomerGstin}
              placeholder="Optional for GST invoices"
              placeholderTextColor={theme.colors.textTertiary}
              autoCapitalize="characters"
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Note</Text>
            <TextInput
              style={styles.fieldInput}
              value={note}
              onChangeText={setNote}
              placeholder="e.g. Installation scheduled Friday"
              placeholderTextColor={theme.colors.textTertiary}
            />
          </View>
        </View>

        {/* Live Summary */}
        <View style={styles.summaryCard}>
          <View style={styles.sumRow}>
            <Text style={styles.sumLabel}>Subtotal</Text>
            <Text style={[styles.sumVal, theme.tabular]}>
              {formatMoney(totals.subtotal)}
            </Text>
          </View>
          {totals.discountAmount > 0 ? (
            <View style={styles.sumRow}>
              <Text style={styles.sumLabel}>Discount</Text>
              <Text style={[styles.sumVal, theme.tabular]}>
                −{formatMoney(totals.discountAmount)}
              </Text>
            </View>
          ) : null}
          {gstEnabled ? (
            <>
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>Taxable Amount</Text>
                <Text style={[styles.sumVal, theme.tabular]}>
                  {formatMoney(totals.taxableAmount)}
                </Text>
              </View>
              {isInterstate ? (
                <View style={styles.sumRow}>
                  <Text style={styles.sumLabel}>IGST ({gstRate}%)</Text>
                  <Text style={[styles.sumVal, theme.tabular]}>
                    {formatMoney(totals.igstAmount)}
                  </Text>
                </View>
              ) : (
                <>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>CGST ({gstRate / 2}%)</Text>
                    <Text style={[styles.sumVal, theme.tabular]}>
                      {formatMoney(totals.cgstAmount)}
                    </Text>
                  </View>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>SGST ({gstRate / 2}%)</Text>
                    <Text style={[styles.sumVal, theme.tabular]}>
                      {formatMoney(totals.sgstAmount)}
                    </Text>
                  </View>
                </>
              )}
            </>
          ) : null}
          <View style={styles.sumDivider} />
          <View style={styles.sumRow}>
            <Text style={styles.grandLabel}>Grand Total</Text>
            <Text style={[styles.grandVal, theme.tabular]}>
              {formatMoney(totals.grandTotal)}
            </Text>
          </View>
          {cart.length > 0 ? (
            <View style={styles.profitRow}>
              <Text style={styles.profitLabel}>Internal est. profit</Text>
              <Text
                style={[
                  styles.profitVal,
                  theme.tabular,
                  {
                    color:
                      totals.profit >= 0
                        ? theme.colors.success
                        : theme.colors.danger,
                  },
                ]}
              >
                {formatMoney(totals.profit)}
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
      </BlurTargetView>

      {/* Sticky Frosted Footer */}
      <GlassSurface
        blurTarget={scrollBlurRef}
        intensity={44}
        tintColor={theme.colors.footerGlass}
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 12) + 4 },
        ]}
      >
        <View style={styles.footerRow}>
          <TouchableOpacity
            style={[
              styles.saveOnlyBtn,
              (cart.length === 0 || saving) && styles.btnDisabled,
            ]}
            disabled={cart.length === 0 || saving}
            onPress={() => handleSubmit(false)}
            activeOpacity={0.78}
          >
            <Text style={styles.saveOnlyText}>Save Only</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.primaryBtn,
              (cart.length === 0 || saving) && styles.btnDisabled,
            ]}
            disabled={cart.length === 0 || saving}
            onPress={() => handleSubmit(true)}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator size="small" color={theme.colors.textInverse} />
            ) : (
              <Ionicons
                name="document-text-outline"
                size={16}
                color={theme.colors.textInverse}
              />
            )}
            <Text style={styles.primaryText}>
              {saving ? 'Saving...' : 'Save & Share PDF'}
            </Text>
          </TouchableOpacity>
        </View>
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
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.9,
      marginBottom: 8,
      marginLeft: 4,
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
      marginBottom: 8,
    },
    searchInput: {
      flex: 1,
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.regular,
      paddingVertical: 0,
    },
    pickerCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginBottom: theme.spacing.l,
      overflow: 'hidden',
    },
    pickerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 11,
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
    oosText: {
      color: theme.colors.danger,
      fontFamily: theme.fonts.semibold,
    },
    pickerPrice: {
      color: theme.colors.textSecondary,
      fontSize: 12.5,
      fontFamily: theme.fonts.semibold,
    },
    card: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      marginBottom: theme.spacing.l,
      overflow: 'hidden',
    },
    emptyCart: {
      paddingVertical: 24,
      paddingHorizontal: theme.spacing.m,
      alignItems: 'center',
    },
    emptyText: {
      color: theme.colors.textTertiary,
      fontSize: 12.5,
      fontFamily: theme.fonts.regular,
      textAlign: 'center',
    },
    cartRow: {
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 12,
      gap: 10,
    },
    cartTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 10,
    },
    cartMeta: {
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
    shortWarn: {
      color: theme.colors.warning,
      fontFamily: theme.fonts.semibold,
    },
    cartControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.s,
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: 2,
    },
    stepBtn: {
      width: 26,
      height: 26,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 6,
    },
    stepBtnDisabled: {
      opacity: 0.35,
    },
    qtyText: {
      minWidth: 24,
      textAlign: 'center',
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.bold,
    },
    rateWrap: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.s,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 8,
      height: 30,
    },
    ratePrefix: {
      color: theme.colors.textTertiary,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
      marginRight: 3,
    },
    rateInput: {
      flex: 1,
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
      paddingVertical: 0,
    },
    lineTotal: {
      minWidth: 68,
      textAlign: 'right',
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.bold,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border,
      marginLeft: theme.spacing.m,
    },
    block: {
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 12,
    },
    discountTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
      gap: 12,
    },
    discountSegWrap: {
      width: 132,
    },
    discountInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.s,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 10,
      height: 36,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 12,
      gap: 12,
    },
    rowMeta: {
      flex: 1,
    },
    rowTitle: {
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.semibold,
    },
    rowSubtitle: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
      marginTop: 2,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
      marginTop: 6,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.borderRadius.pill,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    chipActive: {
      backgroundColor: theme.colors.primaryMuted,
      borderColor: theme.colors.primaryBorder,
    },
    chipText: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontFamily: theme.fonts.medium,
    },
    chipTextActive: {
      color: theme.colors.primary,
      fontFamily: theme.fonts.semibold,
    },
    field: {
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 10,
    },
    fieldLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginBottom: 4,
    },
    fieldInput: {
      flex: 1,
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.medium,
      paddingVertical: 2,
    },
    summaryCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.borderStrong,
      padding: theme.spacing.m,
      gap: 6,
    },
    sumRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sumLabel: {
      color: theme.colors.textSecondary,
      fontSize: 12.5,
      fontFamily: theme.fonts.regular,
    },
    sumVal: {
      color: theme.colors.text,
      fontSize: 13,
      fontFamily: theme.fonts.semibold,
    },
    sumDivider: {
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
    profitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
    },
    profitLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
    },
    profitVal: {
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
    },
    footer: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.glassBorder,
      paddingHorizontal: theme.spacing.m,
      paddingTop: 12,
    },
    footerRow: {
      flexDirection: 'row',
      gap: 8,
    },
    saveOnlyBtn: {
      flex: 0.42,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.borderStrong,
      backgroundColor: theme.colors.surface,
      paddingVertical: 13,
    },
    saveOnlyText: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    primaryBtn: {
      flex: 0.58,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.primary,
      paddingVertical: 13,
    },
    primaryText: {
      color: theme.colors.textInverse,
      fontSize: 13.5,
      fontFamily: theme.fonts.bold,
    },
    btnDisabled: {
      opacity: 0.45,
    },
  });

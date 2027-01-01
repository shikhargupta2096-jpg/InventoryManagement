import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import { CURRENCIES } from '../utils/constants';
import SlidingSegmentedControl from '../components/SlidingSegmentedControl';

const THEME_SEGMENTS = [
  { key: 'dark', label: 'Dark' },
  { key: 'light', label: 'Light' },
  { key: 'system', label: 'Auto' },
];

const CURRENCY_SEGMENTS = CURRENCIES.map((c) => ({
  key: c.key,
  label: c.label,
}));

function csvEscape(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function SettingsScreen({ navigation }) {
  const { theme, mode, setMode } = useTheme();
  const { isSupabaseConfigured, user, signOut, exitDemoMode } = useAuth();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const {
    currency,
    setCurrency,
    defaultMinStock,
    setDefaultMinStock,
    quoteMarkup,
    setQuoteMarkup,
    applyQuoteMarkup,
    businessProfile,
    setBusinessProfile,
    formatMoney,
  } = useSettings();
  const [markupDraft, setMarkupDraft] = useState(String(quoteMarkup));

  useEffect(() => {
    setMarkupDraft(String(quoteMarkup));
  }, [quoteMarkup]);
  const { products, categories, isLive, loading, syncError, stats, refresh, resetDemoData } =
    useInventory();
  const { showToast } = useToast();

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Settings',
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
        >
          <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, styles.headerBtn, theme.colors.textSecondary]);

  const handleStepMinStock = (delta) => {
    Haptics.selectionAsync().catch(() => {});
    setDefaultMinStock(defaultMinStock + delta);
  };

  const handleStepMarkup = (delta) => {
    Haptics.selectionAsync().catch(() => {});
    setQuoteMarkup(quoteMarkup + delta);
  };

  const handleChangeMarkup = (text) => {
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, 3);
    setMarkupDraft(cleaned);
    if (cleaned !== '') {
      const parsed = parseInt(cleaned, 10);
      if (!Number.isNaN(parsed)) {
        setQuoteMarkup(parsed);
      }
    }
  };

  const handleBlurMarkup = () => {
    if (markupDraft === '') {
      setMarkupDraft(String(quoteMarkup));
      return;
    }
    const clamped = Math.max(0, Math.min(500, parseInt(markupDraft, 10) || 0));
    setQuoteMarkup(clamped);
    setMarkupDraft(String(clamped));
  };

  const handleExportCsv = async () => {
    Haptics.selectionAsync().catch(() => {});
    try {
      const header = [
        'Name',
        'SKU',
        'Category',
        'Wattage',
        'Color Temp',
        'Finish',
        'Stock',
        'Min Alert',
        `Unit Price (${currency})`,
        `Total Value (${currency})`,
      ].join(',');

      const rows = products.map((p) => {
        const qty = Number(p.stock) || 0;
        const price = Number(p.price) || 0;
        return [
          csvEscape(p.name),
          csvEscape(p.sku),
          csvEscape(p.category),
          csvEscape(p.wattage),
          csvEscape(p.colorTemp),
          csvEscape(p.finish),
          qty,
          Number(p.minStock) || 0,
          price,
          qty * price,
        ].join(',');
      });

      const csv = [header, ...rows].join('\n');
      await Share.share({
        title: 'Lighting Inventory Export (CSV)',
        message: csv,
      });
    } catch (err) {
      console.warn('Export failed:', err?.message);
      showToast({
        message: 'Could not export inventory.',
        tone: 'danger',
      });
    }
  };

  const handleResetDemo = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => {}
    );
    resetDemoData();
    showToast({
      message: 'Demo inventory restored to defaults',
      tone: 'success',
    });
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign out?',
      'Your inventory remains safely saved in Supabase. Sign back in with Google anytime.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: () => {
            signOut();
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Appearance */}
      <Text style={styles.sectionLabel}>APPEARANCE</Text>
      <View style={styles.card}>
        <View style={styles.block}>
          <Text style={styles.rowTitle}>Theme</Text>
          <Text style={styles.rowSubtitle}>
            Auto follows your phone's dark or light setting.
          </Text>
          <View style={styles.controlWrap}>
            <SlidingSegmentedControl
              segments={THEME_SEGMENTS}
              selectedKey={mode}
              onSelect={setMode}
            />
          </View>
        </View>
      </View>

      {/* Preferences */}
      <Text style={styles.sectionLabel}>PREFERENCES</Text>
      <View style={styles.card}>
        <View style={styles.block}>
          <Text style={styles.rowTitle}>Currency</Text>
          <Text style={styles.rowSubtitle}>
            Applied across Overview, Catalog, and product forms.
          </Text>
          <View style={styles.controlWrap}>
            <SlidingSegmentedControl
              segments={CURRENCY_SEGMENTS}
              selectedKey={currency}
              onSelect={setCurrency}
            />
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.row}>
          <View style={styles.rowMeta}>
            <Text style={styles.rowTitle}>Default Min Alert</Text>
            <Text style={styles.rowSubtitle}>
              Pre-filled threshold for new products
            </Text>
          </View>
          <View style={styles.stepper}>
            <TouchableOpacity
              onPress={() => handleStepMinStock(-1)}
              disabled={defaultMinStock <= 0}
              style={[
                styles.stepBtn,
                defaultMinStock <= 0 && styles.stepBtnDisabled,
              ]}
            >
              <Ionicons
                name="remove"
                size={15}
                color={
                  defaultMinStock <= 0
                    ? theme.colors.textTertiary
                    : theme.colors.text
                }
              />
            </TouchableOpacity>
            <Text style={[styles.stepValue, theme.tabular]}>
              {defaultMinStock}
            </Text>
            <TouchableOpacity
              onPress={() => handleStepMinStock(1)}
              style={styles.stepBtn}
            >
              <Ionicons name="add" size={15} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.row}>
          <View style={styles.rowMeta}>
            <Text style={styles.rowTitle}>Quote Markup</Text>
            <Text style={[styles.rowSubtitle, theme.tabular]}>
              Share Quote · {formatMoney(1000)} →{' '}
              {formatMoney(applyQuoteMarkup(1000))}
            </Text>
          </View>
          <View style={styles.stepper}>
            <TouchableOpacity
              onPress={() => handleStepMarkup(-5)}
              disabled={quoteMarkup <= 0}
              style={[
                styles.stepBtn,
                quoteMarkup <= 0 && styles.stepBtnDisabled,
              ]}
            >
              <Ionicons
                name="remove"
                size={15}
                color={
                  quoteMarkup <= 0
                    ? theme.colors.textTertiary
                    : theme.colors.text
                }
              />
            </TouchableOpacity>
            <View style={styles.markupInputWrap}>
              <TextInput
                style={[styles.markupInput, theme.tabular]}
                value={markupDraft}
                onChangeText={handleChangeMarkup}
                onBlur={handleBlurMarkup}
                keyboardType="number-pad"
                maxLength={3}
                selectTextOnFocus
                accessibilityLabel="Quote markup percentage"
              />
              <Text style={styles.markupSuffix}>%</Text>
            </View>
            <TouchableOpacity
              onPress={() => handleStepMarkup(5)}
              disabled={quoteMarkup >= 500}
              style={[
                styles.stepBtn,
                quoteMarkup >= 500 && styles.stepBtnDisabled,
              ]}
            >
              <Ionicons
                name="add"
                size={15}
                color={
                  quoteMarkup >= 500
                    ? theme.colors.textTertiary
                    : theme.colors.text
                }
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Catalog Management */}
      <Text style={styles.sectionLabel}>MANAGEMENT</Text>
      <View style={styles.card}>
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('SalesHistory')}
        >
          <View style={styles.rowLeft}>
            <View style={styles.iconTile}>
              <Ionicons
                name="receipt-outline"
                size={17}
                color={theme.colors.primary}
              />
            </View>
            <View>
              <Text style={styles.rowTitle}>Sales History</Text>
              <Text style={styles.rowSubtitle}>
                Bills, profit summary, GST invoices &amp; voids
              </Text>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={theme.colors.textTertiary}
          />
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('PurchaseHistory')}
        >
          <View style={styles.rowLeft}>
            <View style={styles.iconTile}>
              <Ionicons
                name="bag-add-outline"
                size={17}
                color={theme.colors.primary}
              />
            </View>
            <View>
              <Text style={styles.rowTitle}>Purchase History</Text>
              <Text style={styles.rowSubtitle}>
                Supplier bills, cost updates &amp; Input GST (ITC)
              </Text>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={theme.colors.textTertiary}
          />
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('GstReport')}
        >
          <View style={styles.rowLeft}>
            <View style={styles.iconTile}>
              <Ionicons
                name="stats-chart-outline"
                size={17}
                color={theme.colors.primary}
              />
            </View>
            <View>
              <Text style={styles.rowTitle}>Quarterly GST Report</Text>
              <Text style={styles.rowSubtitle}>
                FY quarters, Output vs ITC, PDF &amp; CA CSV exports
              </Text>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={theme.colors.textTertiary}
          />
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('ShareCatalog')}
        >
          <View style={styles.rowLeft}>
            <View style={styles.iconTile}>
              <Ionicons
                name="document-text-outline"
                size={17}
                color={theme.colors.primary}
              />
            </View>
            <View>
              <Text style={styles.rowTitle}>Share Catalog PDF</Text>
              <Text style={styles.rowSubtitle}>
                Build a customer brochure by category
              </Text>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={theme.colors.textTertiary}
          />
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('CategoryManager')}
        >
          <View style={styles.rowLeft}>
            <View style={styles.iconTile}>
              <Ionicons
                name="pricetag-outline"
                size={17}
                color={theme.colors.primary}
              />
            </View>
            <View>
              <Text style={styles.rowTitle}>Manage Categories</Text>
              <Text style={styles.rowSubtitle}>
                {categories.length} configured categories
              </Text>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={theme.colors.textTertiary}
          />
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.7}
          onPress={handleExportCsv}
        >
          <View style={styles.rowLeft}>
            <View style={styles.iconTile}>
              <Ionicons
                name="share-outline"
                size={17}
                color={theme.colors.textSecondary}
              />
            </View>
            <View>
              <Text style={styles.rowTitle}>Export Inventory (CSV)</Text>
              <Text style={styles.rowSubtitle}>
                Share {stats.totalSkus} SKUs via WhatsApp, Mail, or Files
              </Text>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={16}
            color={theme.colors.textTertiary}
          />
        </TouchableOpacity>
      </View>

      {/* Business Profile (PDF Branding) */}
      <Text style={styles.sectionLabel}>BUSINESS PROFILE</Text>
      <View style={styles.card}>
        <View style={styles.inputField}>
          <Text style={styles.fieldLabel}>Showroom Name</Text>
          <TextInput
            style={styles.textInput}
            value={businessProfile.name}
            onChangeText={(text) => setBusinessProfile({ name: text })}
            placeholder="Optional — shown on PDF header"
            placeholderTextColor={theme.colors.textTertiary}
            accessibilityLabel="Business name"
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.inputField}>
          <Text style={styles.fieldLabel}>Phone / WhatsApp</Text>
          <TextInput
            style={[styles.textInput, theme.tabular]}
            value={businessProfile.phone}
            onChangeText={(text) => setBusinessProfile({ phone: text })}
            placeholder="Optional — e.g. +91 8317036078"
            placeholderTextColor={theme.colors.textTertiary}
            keyboardType="phone-pad"
            accessibilityLabel="Business phone"
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.inputField}>
          <Text style={styles.fieldLabel}>Address / Instagram</Text>
          <TextInput
            style={styles.textInput}
            value={businessProfile.address}
            onChangeText={(text) => setBusinessProfile({ address: text })}
            placeholder="Optional — shown on PDF header"
            placeholderTextColor={theme.colors.textTertiary}
            accessibilityLabel="Business address"
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.inputField}>
          <Text style={styles.fieldLabel}>Store GSTIN</Text>
          <TextInput
            style={[styles.textInput, theme.tabular]}
            value={businessProfile.gstin || ''}
            onChangeText={(text) => setBusinessProfile({ gstin: text })}
            placeholder="Optional — printed on GST tax invoices"
            placeholderTextColor={theme.colors.textTertiary}
            autoCapitalize="characters"
            accessibilityLabel="Business GSTIN"
          />
        </View>
      </View>

      {/* Data & Sync */}
      <Text style={styles.sectionLabel}>DATA &amp; SYNC</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <View
              style={[
                styles.iconTile,
                isLive && styles.iconTileLive,
              ]}
            >
              <Ionicons
                name={
                  isLive
                    ? 'cloud-done-outline'
                    : isSupabaseConfigured && user && !loading
                    ? 'warning-outline'
                    : 'cloud-offline-outline'
                }
                size={17}
                color={
                  isLive
                    ? theme.colors.success
                    : isSupabaseConfigured && user && !loading
                    ? theme.colors.warning
                    : theme.colors.textSecondary
                }
              />
            </View>
            <View style={styles.syncMeta}>
              <Text style={styles.rowTitle}>
                {isLive
                  ? 'Supabase Cloud (Live)'
                  : isSupabaseConfigured && user
                  ? loading
                    ? 'Connecting to Supabase...'
                    : 'Cloud Sync Offline'
                  : isSupabaseConfigured
                  ? 'Demo Mode (Not Signed In)'
                  : 'Local Demo Mode'}
              </Text>
              <Text style={styles.rowSubtitle}>
                {isLive
                  ? user?.email
                    ? `Signed in as ${user.email}`
                    : 'Changes sync across devices in real time.'
                  : isSupabaseConfigured && user
                  ? [
                      user.email ? `Signed in as ${user.email}` : null,
                      syncError || 'Waiting for cloud connection...',
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : isSupabaseConfigured
                  ? 'Sign in with Google to sync your private cloud database.'
                  : 'Add EXPO_PUBLIC_SUPABASE_* keys to .env to enable Google sign-in & cloud sync.'}
              </Text>
            </View>
          </View>
        </View>

        {isSupabaseConfigured && user ? (
          <>
            {!isLive && !loading ? (
              <>
                <View style={styles.divider} />
                <TouchableOpacity
                  style={styles.row}
                  activeOpacity={0.7}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    refresh();
                  }}
                >
                  <View style={styles.rowLeft}>
                    <View style={styles.iconTile}>
                      <Ionicons
                        name="refresh-outline"
                        size={17}
                        color={theme.colors.primary}
                      />
                    </View>
                    <View>
                      <Text style={styles.rowTitle}>Retry Sync</Text>
                      <Text style={styles.rowSubtitle}>
                        Reconnect to your Supabase cloud inventory
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </>
            ) : null}
            <View style={styles.divider} />
            <TouchableOpacity
              style={styles.row}
              activeOpacity={0.7}
              onPress={handleSignOut}
            >
              <View style={styles.rowLeft}>
                <View style={styles.iconTile}>
                  <Ionicons
                    name="log-out-outline"
                    size={17}
                    color={theme.colors.danger}
                  />
                </View>
                <View>
                  <Text style={[styles.rowTitle, { color: theme.colors.danger }]}>
                    Sign Out
                  </Text>
                  <Text style={styles.rowSubtitle}>
                    Keep your data saved &amp; switch Google accounts
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          </>
        ) : isSupabaseConfigured ? (
          <>
            <View style={styles.divider} />
            <TouchableOpacity
              style={styles.row}
              activeOpacity={0.7}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                navigation.goBack();
                exitDemoMode();
              }}
            >
              <View style={styles.rowLeft}>
                <View style={styles.iconTile}>
                  <Ionicons
                    name="logo-google"
                    size={16}
                    color={theme.colors.primary}
                  />
                </View>
                <View>
                  <Text style={styles.rowTitle}>Sign In with Google</Text>
                  <Text style={styles.rowSubtitle}>
                    Connect your Supabase cloud inventory
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          </>
        ) : null}

        {!isLive && !(isSupabaseConfigured && user) ? (
          <>
            <View style={styles.divider} />
            <TouchableOpacity
              style={styles.row}
              activeOpacity={0.7}
              onPress={handleResetDemo}
            >
              <View style={styles.rowLeft}>
                <View style={styles.iconTile}>
                  <Ionicons
                    name="refresh-outline"
                    size={17}
                    color={theme.colors.warning}
                  />
                </View>
                <View>
                  <Text style={styles.rowTitle}>Reset Demo Data</Text>
                  <Text style={styles.rowSubtitle}>
                    Restore default sample fixtures & categories
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          </>
        ) : null}
      </View>

      {/* About Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerTitle}>Lighting Inventory App</Text>
        <Text style={[styles.footerSub, theme.tabular]}>
          v0.2.0-alpha · Expo SDK 58 · {stats.totalSkus} SKUs ·{' '}
          {stats.totalItems} units
        </Text>
      </View>
    </ScrollView>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.m,
      paddingBottom: 44,
    },
    headerBtn: {
      padding: 4,
    },
    sectionLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.9,
      marginBottom: 8,
      marginLeft: 4,
      marginTop: 8,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.border,
      marginBottom: theme.spacing.m,
      overflow: 'hidden',
    },
    block: {
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 14,
    },
    controlWrap: {
      marginTop: 12,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 13,
      gap: 12,
    },
    rowLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    rowMeta: {
      flex: 1,
    },
    syncMeta: {
      flex: 1,
    },
    rowTitle: {
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.semibold,
      letterSpacing: -0.1,
    },
    rowSubtitle: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
      marginTop: 2,
      lineHeight: 16,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border,
      marginLeft: theme.spacing.m,
    },
    iconTile: {
      width: 36,
      height: 36,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconTileLive: {
      backgroundColor: theme.colors.successMuted,
      borderColor: theme.colors.successBorder,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 2,
      paddingVertical: 2,
    },
    stepBtn: {
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.borderRadius.s,
    },
    stepBtnDisabled: {
      opacity: 0.35,
    },
    stepValue: {
      minWidth: 28,
      textAlign: 'center',
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.bold,
    },
    markupInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 46,
      paddingHorizontal: 2,
    },
    markupInput: {
      minWidth: 26,
      paddingVertical: 0,
      paddingHorizontal: 0,
      textAlign: 'right',
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.bold,
    },
    markupSuffix: {
      color: theme.colors.textTertiary,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
      marginLeft: 1,
    },
    inputField: {
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 11,
    },
    fieldLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginBottom: 4,
    },
    textInput: {
      color: theme.colors.text,
      fontSize: 14,
      fontFamily: theme.fonts.medium,
      paddingVertical: 2,
    },
    footer: {
      alignItems: 'center',
      paddingTop: theme.spacing.l,
      paddingBottom: theme.spacing.s,
    },
    footerTitle: {
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
    },
    footerSub: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 2,
    },
  });

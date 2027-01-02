import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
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
import { useToast } from '../context/ToastContext';
import { applyMarkupPercent, exportCatalogPdf } from '../utils/catalogPdf';

export default function ShareCatalogScreen({ navigation, route }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const { currency, quoteMarkup, businessProfile, formatMoney } = useSettings();
  const { products, categories } = useInventory();
  const { showToast } = useToast();

  // Optional initial category passed from Catalog when already filtered
  const initialCat = route?.params?.initialCategory;
  const [selectedCategories, setSelectedCategories] = useState(() =>
    initialCat && initialCat !== 'ALL' && initialCat !== 'LOW' && initialCat !== 'OUT'
      ? [initialCat]
      : []
  );
  const [excludedIds, setExcludedIds] = useState(() => new Set());
  const [showPrices, setShowPrices] = useState(true);
  const [includeOos, setIncludeOos] = useState(false);
  const [markup, setMarkup] = useState(quoteMarkup);
  const [markupDraft, setMarkupDraft] = useState(String(quoteMarkup));
  const [exporting, setExporting] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Share Catalog PDF',
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Close share catalog"
        >
          <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, styles.headerBtn, theme.colors.textSecondary]);

  const toggleCategory = (catKey) => {
    Haptics.selectionAsync().catch(() => {});
    if (catKey === 'ALL') {
      setSelectedCategories([]);
      return;
    }
    setSelectedCategories((prev) =>
      prev.includes(catKey)
        ? prev.filter((k) => k !== catKey)
        : [...prev, catKey]
    );
  };

  const eligibleProducts = useMemo(() => {
    return products
      .filter((item) => {
        const stock = Number(item.stock) || 0;
        if (!includeOos && stock <= 0) return false;
        if (
          selectedCategories.length > 0 &&
          !selectedCategories.includes(item.category)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const catCmp = String(a.category || '').localeCompare(
          String(b.category || '')
        );
        if (catCmp !== 0) return catCmp;
        return String(a.name || '').localeCompare(String(b.name || ''));
      });
  }, [products, includeOos, selectedCategories]);

  const includedProducts = useMemo(
    () => eligibleProducts.filter((p) => !excludedIds.has(p.id)),
    [eligibleProducts, excludedIds]
  );

  const allChecked =
    eligibleProducts.length > 0 &&
    includedProducts.length === eligibleProducts.length;

  const handleToggleItem = (id) => {
    Haptics.selectionAsync().catch(() => {});
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAll = () => {
    Haptics.selectionAsync().catch(() => {});
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (allChecked) {
        eligibleProducts.forEach((p) => next.add(p.id));
      } else {
        eligibleProducts.forEach((p) => next.delete(p.id));
      }
      return next;
    });
  };

  const handleStepMarkup = (delta) => {
    Haptics.selectionAsync().catch(() => {});
    const next = Math.max(0, Math.min(500, markup + delta));
    setMarkup(next);
    setMarkupDraft(String(next));
  };

  const handleChangeMarkup = (text) => {
    const cleaned = text.replace(/[^0-9]/g, '').slice(0, 3);
    setMarkupDraft(cleaned);
    if (cleaned !== '') {
      const parsed = parseInt(cleaned, 10);
      if (!Number.isNaN(parsed)) {
        const clamped = Math.max(0, Math.min(500, parsed));
        setMarkup(clamped);
        if (clamped !== parsed) {
          setMarkupDraft(String(clamped));
        }
      }
    }
  };

  const handleBlurMarkup = () => {
    if (markupDraft === '') {
      setMarkupDraft(String(markup));
      return;
    }
    const clamped = Math.max(0, Math.min(500, parseInt(markupDraft, 10) || 0));
    setMarkup(clamped);
    setMarkupDraft(String(clamped));
  };

  const handleGenerate = async () => {
    if (includedProducts.length === 0 || exporting) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setExporting(true);
    try {
      await exportCatalogPdf({
        products: includedProducts,
        currency,
        showPrices,
        markupPercent: markup,
        businessProfile,
      });
    } catch (err) {
      console.warn('Catalog PDF export failed:', err?.message);
      showToast({
        message: 'Could not generate catalog PDF.',
        tone: 'danger',
      });
    } finally {
      setExporting(false);
    }
  };

  const count = includedProducts.length;
  const switchTrackOff = theme.isDark ? '#27272A' : '#D6D3CD';
  const switchThumbOn = theme.colors.textInverse;
  const switchThumbOff = '#FFFFFF';
  const scrollBlurRef = useRef(null);

  return (
    <View style={styles.root}>
      <BlurTargetView ref={scrollBlurRef} style={styles.root}>
        <AmbientBackdrop />
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        {/* Categories */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>CATEGORIES</Text>
          <Text style={[styles.sectionMeta, theme.tabular]}>
            {selectedCategories.length === 0
              ? `All (${categories.length})`
              : `${selectedCategories.length} selected`}
          </Text>
        </View>
        <View style={styles.chipWrap}>
          <TouchableOpacity
            style={[
              styles.chip,
              selectedCategories.length === 0 && styles.chipActive,
            ]}
            onPress={() => toggleCategory('ALL')}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedCategories.length === 0 }}
          >
            <Text
              style={[
                styles.chipText,
                selectedCategories.length === 0 && styles.chipTextActive,
              ]}
            >
              All
            </Text>
          </TouchableOpacity>
          {categories.map((cat) => {
            const active = selectedCategories.includes(cat.key);
            return (
              <TouchableOpacity
                key={cat.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => toggleCategory(cat.key)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* PDF Options */}
        <Text style={styles.sectionLabel}>PDF OPTIONS</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowMeta}>
              <Text style={styles.rowTitle}>Show Prices</Text>
              <Text style={styles.rowSubtitle}>
                Off exports a specs-only lookbook
              </Text>
            </View>
            <Switch
              value={showPrices}
              onValueChange={(v) => {
                Haptics.selectionAsync().catch(() => {});
                setShowPrices(v);
              }}
              trackColor={{ false: switchTrackOff, true: theme.colors.primary }}
              thumbColor={showPrices ? switchThumbOn : switchThumbOff}
              accessibilityLabel="Show prices in PDF"
            />
          </View>

          <View style={styles.divider} />

          <View style={[styles.row, !showPrices && styles.rowDisabled]}>
            <View style={styles.rowMeta}>
              <Text style={styles.rowTitle}>Quote Markup</Text>
              <Text style={[styles.rowSubtitle, theme.tabular]}>
                {markup === quoteMarkup
                  ? `Settings default (${quoteMarkup}%) · won't overwrite`
                  : `Override active (Settings stays ${quoteMarkup}%)`}
              </Text>
            </View>
            <View style={styles.stepper}>
              <TouchableOpacity
                onPress={() => handleStepMarkup(-5)}
                disabled={!showPrices || markup <= 0}
                style={[
                  styles.stepBtn,
                  (!showPrices || markup <= 0) && styles.stepBtnDisabled,
                ]}
              >
                <Ionicons
                  name="remove"
                  size={15}
                  color={
                    !showPrices || markup <= 0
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
                  editable={showPrices}
                  keyboardType="number-pad"
                  maxLength={3}
                  selectTextOnFocus
                  accessibilityLabel="PDF quote markup override"
                />
                <Text style={styles.markupSuffix}>%</Text>
              </View>
              <TouchableOpacity
                onPress={() => handleStepMarkup(5)}
                disabled={!showPrices || markup >= 500}
                style={[
                  styles.stepBtn,
                  (!showPrices || markup >= 500) && styles.stepBtnDisabled,
                ]}
              >
                <Ionicons
                  name="add"
                  size={15}
                  color={
                    !showPrices || markup >= 500
                      ? theme.colors.textTertiary
                      : theme.colors.text
                  }
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.rowMeta}>
              <Text style={styles.rowTitle}>Include Out-of-Stock</Text>
              <Text style={styles.rowSubtitle}>
                Follows Show Prices · stock count never printed
              </Text>
            </View>
            <Switch
              value={includeOos}
              onValueChange={(v) => {
                Haptics.selectionAsync().catch(() => {});
                setIncludeOos(v);
              }}
              trackColor={{ false: switchTrackOff, true: theme.colors.primary }}
              thumbColor={includeOos ? switchThumbOn : switchThumbOff}
              accessibilityLabel="Include out-of-stock items in PDF"
            />
          </View>
        </View>

        {/* Fixtures Checklist */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionLabel, theme.tabular]}>
            FIXTURES ({includedProducts.length}/{eligibleProducts.length})
          </Text>
          {eligibleProducts.length > 0 ? (
            <TouchableOpacity
              onPress={handleToggleAll}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.linkAction}>
                {allChecked ? 'Uncheck all' : 'Check all'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.card}>
          {eligibleProducts.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyText}>
                No fixtures match these filters.
              </Text>
            </View>
          ) : (
            eligibleProducts.map((item, idx) => {
              const checked = !excludedIds.has(item.id);
              const isOut = (Number(item.stock) || 0) <= 0;
              const isLast = idx === eligibleProducts.length - 1;
              const custPrice = applyMarkupPercent(item.price, markup);

              return (
                <View key={item.id}>
                  <TouchableOpacity
                    style={styles.itemRow}
                    activeOpacity={0.72}
                    onPress={() => handleToggleItem(item.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    accessibilityLabel={`Include ${item.name}`}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        checked && styles.checkboxChecked,
                      ]}
                    >
                      {checked ? (
                        <Ionicons
                          name="checkmark"
                          size={12}
                          color={theme.colors.textInverse}
                        />
                      ) : null}
                    </View>

                    <View style={styles.itemMeta}>
                      <Text
                        style={[
                          styles.itemName,
                          !checked && styles.itemNameMuted,
                        ]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      <Text style={[styles.itemSub, theme.tabular]}>
                        {item.sku} · {item.category}
                        {isOut ? (
                          <Text style={styles.itemOos}> · Out of stock</Text>
                        ) : null}
                      </Text>
                    </View>

                    {showPrices ? (
                      <Text style={[styles.itemPrice, theme.tabular]}>
                        {formatMoney(custPrice)}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                  {!isLast ? <View style={styles.divider} /> : null}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
      </BlurTargetView>

      {/* Sticky Frosted Footer CTA */}
      <GlassSurface
        blurTarget={scrollBlurRef}
        intensity={44}
        tintColor={theme.colors.footerGlass}
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 12) + 4 },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.generateBtn,
            (count === 0 || exporting) && styles.generateBtnDisabled,
          ]}
          activeOpacity={0.85}
          disabled={count === 0 || exporting}
          onPress={handleGenerate}
        >
          {exporting ? (
            <ActivityIndicator size="small" color={theme.colors.textInverse} />
          ) : (
            <Ionicons
              name="document-text-outline"
              size={17}
              color={theme.colors.textInverse}
            />
          )}
          <Text style={styles.generateText}>
            {exporting
              ? 'Generating PDF...'
              : count === 0
              ? 'Select at least 1 fixture'
              : `Generate & Share PDF (${count} ${
                  count === 1 ? 'item' : 'items'
                })`}
          </Text>
        </TouchableOpacity>
      </GlassSurface>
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
    container: {
      flex: 1,
    },
    content: {
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.m,
      paddingBottom: 24,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
      paddingHorizontal: 4,
    },
    sectionLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.9,
      marginBottom: 8,
      marginLeft: 4,
    },
    sectionMeta: {
      color: theme.colors.textSecondary,
      fontSize: 11.5,
      fontFamily: theme.fonts.medium,
      marginBottom: 8,
    },
    linkAction: {
      color: theme.colors.link,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
      marginBottom: 8,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
      marginBottom: theme.spacing.l,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 6.5,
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
    card: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      marginBottom: theme.spacing.l,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 13,
      gap: 12,
    },
    rowDisabled: {
      opacity: 0.45,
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
      lineHeight: 16,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border,
      marginLeft: theme.spacing.m,
    },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.border,
      padding: 2,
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
    emptyWrap: {
      paddingVertical: 28,
      alignItems: 'center',
      paddingHorizontal: theme.spacing.m,
    },
    emptyText: {
      color: theme.colors.textTertiary,
      fontSize: 13,
      fontFamily: theme.fonts.regular,
    },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 11,
      gap: 11,
    },
    checkbox: {
      width: 19,
      height: 19,
      borderRadius: 5,
      borderWidth: 1.5,
      borderColor: theme.colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    itemMeta: {
      flex: 1,
      minWidth: 0,
    },
    itemName: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    itemNameMuted: {
      color: theme.colors.textTertiary,
    },
    itemSub: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 1,
    },
    itemOos: {
      color: theme.colors.danger,
      fontFamily: theme.fonts.semibold,
    },
    itemPrice: {
      color: theme.colors.textSecondary,
      fontSize: 12.5,
      fontFamily: theme.fonts.semibold,
    },
    footer: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.glassBorder,
      paddingHorizontal: theme.spacing.m,
      paddingTop: 12,
    },
    generateBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      paddingVertical: 14,
    },
    generateBtnDisabled: {
      opacity: 0.45,
    },
    generateText: {
      color: theme.colors.textInverse,
      fontSize: 14.5,
      fontFamily: theme.fonts.bold,
    },
  });

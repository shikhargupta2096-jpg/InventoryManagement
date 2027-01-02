import React, { useLayoutEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { useSales } from '../context/SalesContext';
import { usePurchases } from '../context/PurchasesContext';
import { useToast } from '../context/ToastContext';
import {
  buildGstCsvFiles,
  buildQuarterlyGstReport,
  getFyQuarter,
  shiftQuarter,
} from '../utils/gstReport';
import { exportGstCsvFile, exportGstReportPdf } from '../utils/gstReportPdf';
import SlidingSegmentedControl from '../components/SlidingSegmentedControl';
import EmptyState from '../components/EmptyState';
import SaleDetailModal from '../components/SaleDetailModal';
import PurchaseDetailModal from '../components/PurchaseDetailModal';

const TAB_SEGMENTS = [
  { key: 'summary', label: 'Summary' },
  { key: 'items', label: 'Items' },
  { key: 'sales', label: 'Sales' },
  { key: 'purchases', label: 'Purchases' },
];

function formatShortDate(iso) {
  const dt = iso ? new Date(iso) : null;
  if (!dt || Number.isNaN(dt.getTime())) return '';
  try {
    return dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return dt.toISOString().slice(0, 10);
  }
}

export default function GstReportScreen({ navigation }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { currency, businessProfile, formatMoney } = useSettings();
  const { sales } = useSales();
  const { purchases } = usePurchases();
  const { showToast } = useToast();

  const [quarter, setQuarter] = useState(() => getFyQuarter(new Date()));
  const [includeNonGstSales, setIncludeNonGstSales] = useState(false);
  const [activeTab, setActiveTab] = useState('summary');
  const [selectedSale, setSelectedSale] = useState(null);
  const [selectedPurchase, setSelectedPurchase] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Quarterly GST Report',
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

  const report = useMemo(
    () =>
      buildQuarterlyGstReport({
        sales,
        purchases,
        quarter,
        includeNonGstSales,
      }),
    [sales, purchases, quarter, includeNonGstSales]
  );

  const csvBundle = useMemo(() => buildGstCsvFiles(report), [report]);

  const currentQuarter = useMemo(() => getFyQuarter(new Date()), []);
  const isCurrentQuarter = quarter.key === currentQuarter.key;

  const handleShiftQuarter = (delta) => {
    Haptics.selectionAsync().catch(() => {});
    setQuarter((prev) => shiftQuarter(prev, delta));
  };

  const handleExportPdf = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await exportGstReportPdf({ report, currency, businessProfile });
    } catch (err) {
      showToast({
        message: err?.message || 'Could not export GST PDF.',
        tone: 'danger',
      });
    }
  };

  const handleExportCsv = async (csvContent, kind, label) => {
    Haptics.selectionAsync().catch(() => {});
    try {
      await exportGstCsvFile({
        csvContent,
        quarter,
        kind,
        businessProfile,
        dialogTitle: `Share ${label}`,
      });
    } catch (err) {
      showToast({
        message: err?.message || `Could not export ${label}.`,
        tone: 'danger',
      });
    }
  };

  const switchTrackOff = theme.isDark ? '#27272A' : '#D6D3CD';
  const netIsPayable = report.netGstPayable >= 0;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Indian FY Quarter Stepper */}
        <View style={styles.quarterCard}>
          <TouchableOpacity
            onPress={() => handleShiftQuarter(-1)}
            style={styles.qBtn}
            accessibilityRole="button"
            accessibilityLabel="Previous quarter"
          >
            <Ionicons
              name="chevron-back"
              size={18}
              color={theme.colors.text}
            />
          </TouchableOpacity>
          <View style={styles.qCenter}>
            <Text style={styles.qLabel}>{quarter.label}</Text>
            <Text style={[styles.qRange, theme.tabular]}>
              {quarter.rangeLabel}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => handleShiftQuarter(1)}
            disabled={isCurrentQuarter}
            style={[styles.qBtn, isCurrentQuarter && styles.qBtnDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Next quarter"
          >
            <Ionicons
              name="chevron-forward"
              size={18}
              color={
                isCurrentQuarter
                  ? theme.colors.textTertiary
                  : theme.colors.text
              }
            />
          </TouchableOpacity>
        </View>

        {/* Toggle Non-GST sales in item totals */}
        <View style={styles.toggleRow}>
          <View style={styles.toggleMeta}>
            <Text style={styles.toggleTitle}>Include Non-GST Sales</Text>
            <Text style={styles.toggleSub}>
              {report.nonGstSales.count} non-GST{' '}
              {report.nonGstSales.count === 1 ? 'bill' : 'bills'} (
              {report.nonGstSales.units} units) · Tax Summary stays GST-only
            </Text>
          </View>
          <Switch
            value={includeNonGstSales}
            onValueChange={setIncludeNonGstSales}
            trackColor={{ false: switchTrackOff, true: theme.colors.primary }}
            thumbColor={theme.colors.textInverse}
            accessibilityLabel="Include Non-GST sales in totals"
          />
        </View>

        {/* Net GST Card */}
        <View style={styles.netCard}>
          <Text style={styles.eyebrow}>
            {netIsPayable ? 'NET GST PAYABLE' : 'EXCESS ITC CREDIT'}
          </Text>
          <Text
            style={[
              styles.netValue,
              theme.tabular,
              !netIsPayable && { color: theme.colors.success },
            ]}
          >
            {formatMoney(Math.abs(report.netGstPayable))}
          </Text>
          <View style={styles.kpiRow}>
            <View style={styles.kpiCell}>
              <Text style={styles.kpiLabel}>Output GST</Text>
              <Text style={[styles.kpiVal, theme.tabular]}>
                {formatMoney(report.gstSales.totalGst)}
              </Text>
              <Text style={[styles.kpiSub, theme.tabular]}>
                {report.displayedUnitsSold} units sold
              </Text>
            </View>
            <View style={styles.kpiSep} />
            <View style={styles.kpiCell}>
              <Text style={styles.kpiLabel}>Input GST (ITC)</Text>
              <Text
                style={[
                  styles.kpiVal,
                  theme.tabular,
                  { color: theme.colors.success },
                ]}
              >
                {formatMoney(report.purchaseTax.totalGst)}
              </Text>
              <Text style={[styles.kpiSub, theme.tabular]}>
                {report.totalUnitsPurchased} purchased
              </Text>
            </View>
          </View>
        </View>

        {/* Export Actions */}
        <TouchableOpacity
          style={styles.pdfBtn}
          onPress={handleExportPdf}
          activeOpacity={0.85}
        >
          <Ionicons
            name="document-text-outline"
            size={17}
            color={theme.colors.textInverse}
          />
          <Text style={styles.pdfBtnText}>Share Quarterly GST PDF</Text>
        </TouchableOpacity>
        <View style={styles.csvRow}>
          <TouchableOpacity
            style={styles.csvBtn}
            onPress={() =>
              handleExportCsv(
                csvBundle.itemSummaryCsv,
                'Items',
                'Item Summary CSV'
              )
            }
          >
            <Text style={styles.csvBtnText}>Items CSV</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.csvBtn}
            onPress={() =>
              handleExportCsv(
                csvBundle.salesRegisterCsv,
                'Sales',
                'Sales Register CSV'
              )
            }
          >
            <Text style={styles.csvBtnText}>Sales CSV</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.csvBtn}
            onPress={() =>
              handleExportCsv(
                csvBundle.purchaseRegisterCsv,
                'Purchases',
                'Purchase Register CSV'
              )
            }
          >
            <Text style={styles.csvBtnText}>Purchases CSV</Text>
          </TouchableOpacity>
        </View>

        {/* Detail Tabs */}
        <View style={styles.segmentWrap}>
          <SlidingSegmentedControl
            segments={TAB_SEGMENTS}
            selectedKey={activeTab}
            onSelect={setActiveTab}
          />
        </View>

        {activeTab === 'summary' ? (
          <>
            <Text style={styles.sectionLabel}>TAX SPLIT (CGST / SGST / IGST)</Text>
            <View style={styles.card}>
              <View style={[styles.splitRow, styles.rowBorder]}>
                <Text style={styles.splitName}>CGST (Net)</Text>
                <Text style={[styles.splitVal, theme.tabular]}>
                  {formatMoney(report.netCgst)}
                </Text>
              </View>
              <View style={[styles.splitRow, styles.rowBorder]}>
                <Text style={styles.splitName}>SGST (Net)</Text>
                <Text style={[styles.splitVal, theme.tabular]}>
                  {formatMoney(report.netSgst)}
                </Text>
              </View>
              <View style={styles.splitRow}>
                <Text style={styles.splitName}>IGST (Net)</Text>
                <Text style={[styles.splitVal, theme.tabular]}>
                  {formatMoney(report.netIgst)}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionLabel}>OUTWARD SUPPLIES (B2B / B2C)</Text>
            <View style={styles.card}>
              <View style={[styles.splitRow, styles.rowBorder]}>
                <View>
                  <Text style={styles.splitName}>B2B (With GSTIN)</Text>
                  <Text style={[styles.splitSub, theme.tabular]}>
                    {report.b2bSales.count} bills · {report.b2bSales.units} units
                  </Text>
                </View>
                <Text style={[styles.splitVal, theme.tabular]}>
                  {formatMoney(report.b2bSales.taxable)}
                </Text>
              </View>
              <View style={[styles.splitRow, styles.rowBorder]}>
                <View>
                  <Text style={styles.splitName}>B2C (No GSTIN)</Text>
                  <Text style={[styles.splitSub, theme.tabular]}>
                    {report.b2cSales.count} bills · {report.b2cSales.units} units
                  </Text>
                </View>
                <Text style={[styles.splitVal, theme.tabular]}>
                  {formatMoney(report.b2cSales.taxable)}
                </Text>
              </View>
              <View style={styles.splitRow}>
                <View>
                  <Text style={styles.splitName}>Non-GST Bills (Info)</Text>
                  <Text style={[styles.splitSub, theme.tabular]}>
                    {report.nonGstSales.count} bills · {report.nonGstSales.units}{' '}
                    units
                  </Text>
                </View>
                <Text style={[styles.splitVal, theme.tabular]}>
                  {formatMoney(report.nonGstSales.taxable)}
                </Text>
              </View>
            </View>

            {report.rateBreakdown.length > 0 ? (
              <>
                <Text style={styles.sectionLabel}>BY GST RATE (SALES)</Text>
                <View style={styles.card}>
                  {report.rateBreakdown.map((r, idx) => (
                    <View
                      key={r.rate}
                      style={[
                        styles.splitRow,
                        idx < report.rateBreakdown.length - 1 &&
                          styles.rowBorder,
                      ]}
                    >
                      <View>
                        <Text style={styles.splitName}>{r.rate}% GST</Text>
                        <Text style={[styles.splitSub, theme.tabular]}>
                          Taxable {formatMoney(r.taxable)} · {r.count}{' '}
                          {r.count === 1 ? 'bill' : 'bills'}
                        </Text>
                      </View>
                      <Text style={[styles.splitVal, theme.tabular]}>
                        {formatMoney(r.totalGst)}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </>
        ) : null}

        {activeTab === 'items' ? (
          report.itemSummary.length > 0 ? (
            <View style={styles.card}>
              {report.itemSummary.map((item, idx) => (
                <View
                  key={item.key}
                  style={[
                    styles.listRow,
                    idx < report.itemSummary.length - 1 && styles.rowBorder,
                  ]}
                >
                  <View style={styles.listLeft}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      {item.productName}
                    </Text>
                    <Text style={[styles.listSub, theme.tabular]}>
                      {item.sku || item.category} · Out {formatMoney(item.outputGst)}{' '}
                      · ITC {formatMoney(item.inputGst)}
                    </Text>
                  </View>
                  <View style={styles.listRight}>
                    <Text style={[styles.itemQtySold, theme.tabular]}>
                      Sold {item.soldQty}
                    </Text>
                    <Text style={[styles.itemQtyPur, theme.tabular]}>
                      Bought {item.purchasedQty}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <EmptyState
              icon="cube-outline"
              title="No item activity"
              subtitle="No sales or purchases match this quarter and filter."
            />
          )
        ) : null}

        {activeTab === 'sales' ? (
          report.salesBills.length > 0 ? (
            <View style={styles.card}>
              {report.salesBills.map((s, idx) => (
                <TouchableOpacity
                  key={s.id}
                  style={[
                    styles.listRow,
                    idx < report.salesBills.length - 1 && styles.rowBorder,
                  ]}
                  onPress={() => setSelectedSale(s)}
                >
                  <View style={styles.listLeft}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      {s.customerName || 'Walk-in Customer'}
                    </Text>
                    <Text style={[styles.listSub, theme.tabular]}>
                      {s.invoiceNumber} · {formatShortDate(s.soldAt)}
                      {s.gstEnabled ? ` · GST ${s.gstRate}%` : ' · Non-GST'}
                    </Text>
                  </View>
                  <Text style={[styles.listAmount, theme.tabular]}>
                    {formatMoney(s.grandTotal)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <EmptyState
              icon="receipt-outline"
              title="No matching sales"
              subtitle="No sales bills match this quarter. Try toggling Include Non-GST Sales."
            />
          )
        ) : null}

        {activeTab === 'purchases' ? (
          report.purchaseBills.length > 0 ? (
            <View style={styles.card}>
              {report.purchaseBills.map((p, idx) => (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.listRow,
                    idx < report.purchaseBills.length - 1 && styles.rowBorder,
                  ]}
                  onPress={() => setSelectedPurchase(p)}
                >
                  <View style={styles.listLeft}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      {p.supplierName || 'Supplier Purchase'}
                    </Text>
                    <Text style={[styles.listSub, theme.tabular]}>
                      {p.purchaseNumber} · {formatShortDate(p.purchasedAt)}
                      {p.gstEnabled ? ` · ITC ${p.gstRate}%` : ' · Non-GST'}
                    </Text>
                  </View>
                  <Text style={[styles.listAmount, theme.tabular]}>
                    {formatMoney(p.grandTotal)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <EmptyState
              icon="bag-add-outline"
              title="No purchases in this quarter"
              subtitle="Record supplier purchase bills to claim Input Tax Credit (ITC)."
              actionLabel="Record Purchase"
              onAction={() => navigation.navigate('RecordPurchase')}
            />
          )
        ) : null}
      </ScrollView>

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
    content: {
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.m,
      paddingBottom: 44,
    },
    quarterCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.border,
      paddingHorizontal: 8,
      paddingVertical: 8,
      marginBottom: 10,
    },
    qBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: theme.colors.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    qBtnDisabled: {
      opacity: 0.4,
    },
    qCenter: {
      alignItems: 'center',
    },
    qLabel: {
      color: theme.colors.text,
      fontSize: 15,
      fontFamily: theme.fonts.bold,
    },
    qRange: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
      marginTop: 1,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      paddingHorizontal: 13,
      paddingVertical: 11,
      marginBottom: 12,
      gap: 10,
    },
    toggleMeta: {
      flex: 1,
    },
    toggleTitle: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    toggleSub: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 1,
    },
    netCard: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.xl,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      padding: theme.spacing.m,
      marginBottom: 12,
    },
    eyebrow: {
      color: theme.colors.textTertiary,
      fontSize: 10.5,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 1,
    },
    netValue: {
      color: theme.colors.text,
      fontSize: 30,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.7,
      marginTop: 4,
      marginBottom: 14,
    },
    kpiRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
      paddingTop: 12,
    },
    kpiCell: {
      flex: 1,
    },
    kpiSep: {
      width: 1,
      height: 40,
      backgroundColor: theme.colors.border,
      marginHorizontal: 12,
    },
    kpiLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
    },
    kpiVal: {
      color: theme.colors.text,
      fontSize: 16,
      fontFamily: theme.fonts.bold,
      marginTop: 1,
    },
    kpiSub: {
      color: theme.colors.textSecondary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 2,
    },
    pdfBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      paddingVertical: 13,
      marginBottom: 8,
    },
    pdfBtnText: {
      color: theme.colors.textInverse,
      fontSize: 14,
      fontFamily: theme.fonts.bold,
    },
    csvRow: {
      flexDirection: 'row',
      gap: 7,
      marginBottom: 14,
    },
    csvBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    csvBtnText: {
      color: theme.colors.text,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
    },
    segmentWrap: {
      marginBottom: 14,
    },
    sectionLabel: {
      color: theme.colors.textTertiary,
      fontSize: 10.5,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 1,
      marginTop: 10,
      marginBottom: 7,
    },
    card: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      overflow: 'hidden',
      marginBottom: 6,
    },
    rowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
    },
    splitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 13,
      paddingVertical: 11,
      gap: 8,
    },
    splitName: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    splitSub: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 1,
    },
    splitVal: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.bold,
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 13,
      paddingVertical: 11,
      gap: 10,
    },
    listLeft: {
      flex: 1,
      minWidth: 0,
    },
    listTitle: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    listSub: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.regular,
      marginTop: 1,
    },
    listRight: {
      alignItems: 'flex-end',
    },
    itemQtySold: {
      color: theme.colors.text,
      fontSize: 12.5,
      fontFamily: theme.fonts.bold,
    },
    itemQtyPur: {
      color: theme.colors.success,
      fontSize: 11,
      fontFamily: theme.fonts.medium,
      marginTop: 1,
    },
    listAmount: {
      color: theme.colors.text,
      fontSize: 13.5,
      fontFamily: theme.fonts.bold,
    },
  });

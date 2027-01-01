import { calculateSaleTotals, round2 } from './salesMath';

/**
 * Indian Financial Year quarter helper (QRMP):
 * - Q1: Apr (3) – Jun (5), fyStart = year
 * - Q2: Jul (6) – Sep (8), fyStart = year
 * - Q3: Oct (9) – Dec (11), fyStart = year
 * - Q4: Jan (0) – Mar (2), fyStart = year - 1
 */
export function getFyQuarter(date = new Date()) {
  const dt = date instanceof Date ? date : new Date(date);
  const safe = Number.isNaN(dt.getTime()) ? new Date() : dt;
  const year = safe.getFullYear();
  const month = safe.getMonth();

  let quarter;
  let fyStart;
  let startMonth;

  if (month >= 3 && month <= 5) {
    quarter = 1;
    fyStart = year;
    startMonth = 3;
  } else if (month >= 6 && month <= 8) {
    quarter = 2;
    fyStart = year;
    startMonth = 6;
  } else if (month >= 9 && month <= 11) {
    quarter = 3;
    fyStart = year;
    startMonth = 9;
  } else {
    quarter = 4;
    fyStart = year - 1;
    startMonth = 0;
  }

  const startYear = quarter === 4 ? fyStart + 1 : fyStart;
  const start = new Date(startYear, startMonth, 1, 0, 0, 0, 0);
  const end = new Date(startYear, startMonth + 3, 0, 23, 59, 59, 999);
  const fyEndShort = String((fyStart + 1) % 100).padStart(2, '0');
  const label = `Q${quarter} FY ${fyStart}-${fyEndShort}`;
  const shortLabel = `Q${quarter} FY${String(fyStart % 100).padStart(2, '0')}-${fyEndShort}`;

  const rangeLabel = `${start.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  })} – ${end.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })}`;

  return {
    quarter,
    fyStart,
    label,
    shortLabel,
    rangeLabel,
    start,
    end,
    key: `${fyStart}-Q${quarter}`,
  };
}

export function shiftQuarter(quarterObj, delta = 0) {
  const baseStart = quarterObj?.start ? new Date(quarterObj.start) : getFyQuarter().start;
  const shifted = new Date(
    baseStart.getFullYear(),
    baseStart.getMonth() + delta * 3,
    15
  );
  return getFyQuarter(shifted);
}

export function isInQuarter(isoDate, quarterObj) {
  if (!isoDate || !quarterObj?.start || !quarterObj?.end) return false;
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return false;
  const ts = dt.getTime();
  return ts >= quarterObj.start.getTime() && ts <= quarterObj.end.getTime();
}

export function formatPurchaseNumber(seq = 1, date = new Date()) {
  const year = date.getFullYear();
  const num = Math.max(1, Math.floor(Number(seq) || 1));
  return `PUR-${year}-${String(num).padStart(4, '0')}`;
}

export function parsePurchaseSequence(purchaseNumber, year = new Date().getFullYear()) {
  const match = String(purchaseNumber || '').match(/^PUR-(\d{4})-(\d+)$/);
  if (!match) return 0;
  return Number(match[1]) === year ? parseInt(match[2], 10) || 0 : 0;
}

export function calculatePurchaseTotals({
  items = [],
  discountType = 'flat',
  discountValue = 0,
  gstEnabled = true,
  gstRate = 18,
  gstInclusive = false,
  isInterstate = false,
}) {
  const mapped = items.map((it) => ({
    ...it,
    soldPrice: Math.max(0, round2(it.unitCost)),
    costPrice: Math.max(0, round2(it.unitCost)),
  }));
  const res = calculateSaleTotals({
    items: mapped,
    discountType,
    discountValue,
    gstEnabled,
    gstRate,
    gstInclusive,
    isInterstate,
  });
  return {
    items: res.items.map((it) => {
      const { soldPrice, costPrice, ...rest } = it;
      return {
        ...rest,
        unitCost: soldPrice,
      };
    }),
    subtotal: res.subtotal,
    discountType: res.discountType,
    discountValue: res.discountValue,
    discountAmount: res.discountAmount,
    taxableAmount: res.taxableAmount,
    gstEnabled: res.gstEnabled,
    gstRate: res.gstRate,
    gstInclusive: res.gstInclusive,
    isInterstate: res.isInterstate,
    cgstAmount: res.cgstAmount,
    sgstAmount: res.sgstAmount,
    igstAmount: res.igstAmount,
    gstAmount: res.gstAmount,
    grandTotal: res.grandTotal,
  };
}

/**
 * Allocates a bill's post-discount taxable value and GST proportionally across line items
 * so item-wise totals reconcile exactly with header totals.
 */
function allocateBillToLines(bill, priceKey) {
  const lines = Array.isArray(bill?.items) ? bill.items : [];
  if (lines.length === 0) return [];
  const rawSubtotal = lines.reduce(
    (sum, it) => sum + (Number(it.lineTotal) || (Number(it.qty) || 0) * (Number(it[priceKey]) || 0)),
    0
  );
  const taxableTotal = Number(bill.taxableAmount) || 0;
  const gstTotal = bill.gstEnabled
    ? (Number(bill.cgstAmount) || 0) +
      (Number(bill.sgstAmount) || 0) +
      (Number(bill.igstAmount) || 0)
    : 0;

  let remTaxable = taxableTotal;
  let remGst = gstTotal;

  return lines.map((line, idx) => {
    const qty = Math.max(0, Number(line.qty) || 0);
    const lineRaw =
      Number(line.lineTotal) || qty * (Number(line[priceKey]) || 0);
    const isLast = idx === lines.length - 1;
    const share = rawSubtotal > 0 ? lineRaw / rawSubtotal : 1 / lines.length;
    const lineTaxable = isLast ? round2(remTaxable) : round2(taxableTotal * share);
    const lineGst = isLast ? round2(remGst) : round2(gstTotal * share);
    remTaxable = round2(remTaxable - lineTaxable);
    remGst = round2(remGst - lineGst);
    return {
      line,
      qty,
      taxable: Math.max(0, lineTaxable),
      gst: Math.max(0, lineGst),
    };
  });
}

function emptyTaxBucket() {
  return {
    count: 0,
    units: 0,
    taxable: 0,
    cgst: 0,
    sgst: 0,
    igst: 0,
    totalGst: 0,
    grandTotal: 0,
  };
}

function addToBucket(bucket, bill, units) {
  bucket.count += 1;
  bucket.units += units;
  bucket.taxable = round2(bucket.taxable + (Number(bill.taxableAmount) || 0));
  bucket.cgst = round2(bucket.cgst + (Number(bill.cgstAmount) || 0));
  bucket.sgst = round2(bucket.sgst + (Number(bill.sgstAmount) || 0));
  bucket.igst = round2(bucket.igst + (Number(bill.igstAmount) || 0));
  bucket.totalGst = round2(bucket.cgst + bucket.sgst + bucket.igst);
  bucket.grandTotal = round2(bucket.grandTotal + (Number(bill.grandTotal) || 0));
}

export function buildQuarterlyGstReport({
  sales = [],
  purchases = [],
  quarter = getFyQuarter(),
  includeNonGstSales = false,
}) {
  const quarterSales = sales.filter(
    (s) => s && s.status !== 'voided' && isInQuarter(s.soldAt, quarter)
  );
  const quarterPurchases = purchases.filter(
    (p) => p && p.status !== 'voided' && isInQuarter(p.purchasedAt, quarter)
  );

  const gstSales = emptyTaxBucket();
  const nonGstSales = emptyTaxBucket();
  const b2bSales = emptyTaxBucket();
  const b2cSales = emptyTaxBucket();
  const purchaseTax = emptyTaxBucket();
  const nonGstPurchases = emptyTaxBucket();

  const salesRateMap = new Map();
  const itemMap = new Map();

  const getOrCreateItem = (line) => {
    const key =
      String(line.sku || '').trim().toUpperCase() ||
      line.productId ||
      String(line.productName || 'ITEM').trim().toLowerCase();
    if (!itemMap.has(key)) {
      itemMap.set(key, {
        key,
        productId: line.productId || null,
        productName: line.productName || 'Unnamed Fixture',
        sku: String(line.sku || '').trim().toUpperCase(),
        category: line.category || '',
        soldQty: 0,
        salesTaxable: 0,
        outputGst: 0,
        purchasedQty: 0,
        purchaseTaxable: 0,
        inputGst: 0,
      });
    }
    return itemMap.get(key);
  };

  for (const s of quarterSales) {
    const units = (s.items || []).reduce((sum, l) => sum + (Number(l.qty) || 0), 0);
    if (s.gstEnabled) {
      addToBucket(gstSales, s, units);
      if (String(s.customerGstin || '').trim()) {
        addToBucket(b2bSales, s, units);
      } else {
        addToBucket(b2cSales, s, units);
      }
      const rateKey = Number(s.gstRate) || 0;
      if (!salesRateMap.has(rateKey)) {
        salesRateMap.set(rateKey, {
          rate: rateKey,
          taxable: 0,
          cgst: 0,
          sgst: 0,
          igst: 0,
          totalGst: 0,
          count: 0,
        });
      }
      const rb = salesRateMap.get(rateKey);
      rb.count += 1;
      rb.taxable = round2(rb.taxable + (Number(s.taxableAmount) || 0));
      rb.cgst = round2(rb.cgst + (Number(s.cgstAmount) || 0));
      rb.sgst = round2(rb.sgst + (Number(s.sgstAmount) || 0));
      rb.igst = round2(rb.igst + (Number(s.igstAmount) || 0));
      rb.totalGst = round2(rb.cgst + rb.sgst + rb.igst);
    } else {
      addToBucket(nonGstSales, s, units);
    }

    if (s.gstEnabled || includeNonGstSales) {
      for (const alloc of allocateBillToLines(s, 'soldPrice')) {
        const entry = getOrCreateItem(alloc.line);
        entry.soldQty += alloc.qty;
        entry.salesTaxable = round2(entry.salesTaxable + alloc.taxable);
        entry.outputGst = round2(entry.outputGst + alloc.gst);
      }
    }
  }

  for (const p of quarterPurchases) {
    const units = (p.items || []).reduce((sum, l) => sum + (Number(l.qty) || 0), 0);
    if (p.gstEnabled) {
      addToBucket(purchaseTax, p, units);
    } else {
      addToBucket(nonGstPurchases, p, units);
    }
    for (const alloc of allocateBillToLines(p, 'unitCost')) {
      const entry = getOrCreateItem(alloc.line);
      entry.purchasedQty += alloc.qty;
      entry.purchaseTaxable = round2(entry.purchaseTaxable + alloc.taxable);
      entry.inputGst = round2(entry.inputGst + alloc.gst);
    }
  }

  const netGstPayable = round2(gstSales.totalGst - purchaseTax.totalGst);
  const netCgst = round2(gstSales.cgst - purchaseTax.cgst);
  const netSgst = round2(gstSales.sgst - purchaseTax.sgst);
  const netIgst = round2(gstSales.igst - purchaseTax.igst);

  const displayedSalesCount = includeNonGstSales
    ? gstSales.count + nonGstSales.count
    : gstSales.count;
  const displayedUnitsSold = includeNonGstSales
    ? gstSales.units + nonGstSales.units
    : gstSales.units;
  const displayedTurnover = includeNonGstSales
    ? round2(gstSales.taxable + nonGstSales.taxable)
    : gstSales.taxable;

  const itemSummary = [...itemMap.values()].sort(
    (a, b) =>
      b.soldQty - a.soldQty ||
      b.purchasedQty - a.purchasedQty ||
      a.productName.localeCompare(b.productName)
  );

  const rateBreakdown = [...salesRateMap.values()].sort((a, b) => a.rate - b.rate);

  const includedSalesBills = includeNonGstSales
    ? quarterSales
    : quarterSales.filter((s) => s.gstEnabled);

  return {
    quarter,
    includeNonGstSales,
    gstSales,
    nonGstSales,
    b2bSales,
    b2cSales,
    purchaseTax,
    nonGstPurchases,
    totalUnitsPurchased: purchaseTax.units + nonGstPurchases.units,
    totalPurchaseValue: round2(purchaseTax.taxable + nonGstPurchases.taxable),
    displayedSalesCount,
    displayedUnitsSold,
    displayedTurnover,
    netGstPayable,
    netCgst,
    netSgst,
    netIgst,
    rateBreakdown,
    itemSummary,
    salesBills: includedSalesBills,
    purchaseBills: quarterPurchases,
  };
}

export function csvEscape(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatIsoDateOnly(iso) {
  const dt = iso ? new Date(iso) : null;
  if (!dt || Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

export function buildGstCsvFiles(report) {
  const itemHeader = [
    'Product Name',
    'SKU',
    'Category',
    'Qty Sold',
    'Qty Purchased',
    'Sales Taxable Value',
    'Output GST',
    'Purchase Taxable Value',
    'Input GST (ITC)',
  ].join(',');

  const itemRows = report.itemSummary.map((item) =>
    [
      csvEscape(item.productName),
      csvEscape(item.sku),
      csvEscape(item.category),
      item.soldQty,
      item.purchasedQty,
      item.salesTaxable.toFixed(2),
      item.outputGst.toFixed(2),
      item.purchaseTaxable.toFixed(2),
      item.inputGst.toFixed(2),
    ].join(',')
  );

  const salesHeader = [
    'Invoice #',
    'Date',
    'Type',
    'Customer Name',
    'Customer GSTIN',
    'Units',
    'GST Enabled',
    'GST Rate %',
    'Taxable Value',
    'CGST',
    'SGST',
    'IGST',
    'Grand Total',
    'Payment Mode',
    'Payment Status',
  ].join(',');

  const salesRows = report.salesBills.map((s) => {
    const units = (s.items || []).reduce((sum, l) => sum + (Number(l.qty) || 0), 0);
    const type = !s.gstEnabled
      ? 'Non-GST'
      : String(s.customerGstin || '').trim()
      ? 'B2B'
      : 'B2C';
    return [
      csvEscape(s.invoiceNumber),
      formatIsoDateOnly(s.soldAt),
      type,
      csvEscape(s.customerName || 'Walk-in Customer'),
      csvEscape(s.customerGstin || ''),
      units,
      s.gstEnabled ? 'Yes' : 'No',
      s.gstEnabled ? s.gstRate : 0,
      round2(s.taxableAmount).toFixed(2),
      round2(s.cgstAmount).toFixed(2),
      round2(s.sgstAmount).toFixed(2),
      round2(s.igstAmount).toFixed(2),
      round2(s.grandTotal).toFixed(2),
      csvEscape(s.paymentMode),
      csvEscape(s.paymentStatus),
    ].join(',');
  });

  const purchaseHeader = [
    'Purchase #',
    'Supplier Bill #',
    'Date',
    'Supplier Name',
    'Supplier GSTIN',
    'Units',
    'GST Enabled',
    'GST Rate %',
    'Taxable Value',
    'CGST (ITC)',
    'SGST (ITC)',
    'IGST (ITC)',
    'Grand Total',
    'Payment Mode',
    'Payment Status',
  ].join(',');

  const purchaseRows = report.purchaseBills.map((p) => {
    const units = (p.items || []).reduce((sum, l) => sum + (Number(l.qty) || 0), 0);
    return [
      csvEscape(p.purchaseNumber),
      csvEscape(p.supplierBillNumber || ''),
      formatIsoDateOnly(p.purchasedAt),
      csvEscape(p.supplierName || ''),
      csvEscape(p.supplierGstin || ''),
      units,
      p.gstEnabled ? 'Yes' : 'No',
      p.gstEnabled ? p.gstRate : 0,
      round2(p.taxableAmount).toFixed(2),
      round2(p.cgstAmount).toFixed(2),
      round2(p.sgstAmount).toFixed(2),
      round2(p.igstAmount).toFixed(2),
      round2(p.grandTotal).toFixed(2),
      csvEscape(p.paymentMode),
      csvEscape(p.paymentStatus),
    ].join(',');
  });

  return {
    itemSummaryCsv: [itemHeader, ...itemRows].join('\n'),
    salesRegisterCsv: [salesHeader, ...salesRows].join('\n'),
    purchaseRegisterCsv: [purchaseHeader, ...purchaseRows].join('\n'),
  };
}

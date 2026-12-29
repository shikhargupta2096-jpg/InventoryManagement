export const PAYMENT_MODES = ['Cash', 'UPI', 'Card', 'Bank'];
export const PAYMENT_STATUSES = ['Paid', 'Pending'];
export const GST_RATE_PRESETS = [0, 5, 12, 18, 28];

export function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function buildSpecsSummary(product) {
  if (!product) return '';
  return [product.wattage, product.colorTemp, product.finish]
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .join(' · ');
}

export function formatInvoiceNumber(seq = 1, date = new Date()) {
  const year = date.getFullYear();
  const num = Math.max(1, Math.floor(Number(seq) || 1));
  return `LUM-${year}-${String(num).padStart(4, '0')}`;
}

export function parseInvoiceSequence(invoiceNumber, year = new Date().getFullYear()) {
  const match = String(invoiceNumber || '').match(/^LUM-(\d{4})-(\d+)$/);
  if (!match) return 0;
  return Number(match[1]) === year ? parseInt(match[2], 10) || 0 : 0;
}

/**
 * Pure sale calculation matching LUMINA's exact billing & accounting rules:
 * - profit excludes GST collected for the government (taxableAmount - totalCost)
 * - discount clamps cleanly within [0, subtotal]
 * - intra-state GST splits evenly into CGST + SGST (sgst absorbs odd paisa)
 */
export function calculateSaleTotals({
  items = [],
  discountType = 'flat',
  discountValue = 0,
  gstEnabled = false,
  gstRate = 18,
  isInterstate = false,
}) {
  let subtotal = 0;
  let totalCost = 0;

  const normalizedItems = items.map((item) => {
    const qty = Math.max(1, Math.round(Number(item.qty) || 1));
    const soldPrice = Math.max(0, round2(item.soldPrice));
    const costPrice = Math.max(0, round2(item.costPrice));
    const lineTotal = round2(qty * soldPrice);
    subtotal = round2(subtotal + lineTotal);
    totalCost = round2(totalCost + qty * costPrice);
    return {
      ...item,
      qty,
      soldPrice,
      costPrice,
      lineTotal,
    };
  });

  const rawDiscount = Math.max(0, Number(discountValue) || 0);
  const discountAmount =
    discountType === 'percent'
      ? Math.min(subtotal, round2(subtotal * (Math.min(100, rawDiscount) / 100)))
      : Math.min(subtotal, round2(rawDiscount));

  const taxableAmount = round2(Math.max(0, subtotal - discountAmount));
  const safeGstRate = gstEnabled ? Math.max(0, Math.min(100, Number(gstRate) || 0)) : 0;
  const gstAmount = gstEnabled ? round2(taxableAmount * (safeGstRate / 100)) : 0;

  const cgstAmount =
    gstEnabled && !isInterstate ? round2(gstAmount / 2) : 0;
  const sgstAmount =
    gstEnabled && !isInterstate ? round2(gstAmount - cgstAmount) : 0;
  const igstAmount = gstEnabled && isInterstate ? gstAmount : 0;

  const grandTotal = round2(taxableAmount + gstAmount);
  const profit = round2(taxableAmount - totalCost);

  return {
    items: normalizedItems,
    subtotal,
    discountType: discountType === 'percent' ? 'percent' : 'flat',
    discountValue: discountType === 'percent' ? Math.min(100, rawDiscount) : rawDiscount,
    discountAmount,
    taxableAmount,
    gstEnabled: Boolean(gstEnabled),
    gstRate: safeGstRate,
    isInterstate: Boolean(isInterstate),
    cgstAmount,
    sgstAmount,
    igstAmount,
    gstAmount,
    grandTotal,
    totalCost,
    profit,
  };
}

export function isSameMonth(isoDate, reference = new Date()) {
  if (!isoDate) return false;
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return false;
  return (
    dt.getFullYear() === reference.getFullYear() &&
    dt.getMonth() === reference.getMonth()
  );
}

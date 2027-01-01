import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { DEFAULT_CURRENCY, formatCurrency } from './constants';
import { escapeHtml } from './catalogPdf';
import { round2 } from './salesMath';

function formatInvoiceDate(isoOrDate) {
  const dt = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(dt.getTime())) return '';
  try {
    return dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dt.toISOString().slice(0, 10);
  }
}

function toSlug(value) {
  return String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
}

export function buildInvoiceFileName(sale, businessProfile = {}) {
  const brand = toSlug(businessProfile?.name?.split(/\s+/)[0]) || 'LUMINA';
  const inv = toSlug(sale?.invoiceNumber) || 'Invoice';
  return `${brand}-${inv}.pdf`;
}

/**
 * Generates a clean warm-ivory A4 PDF Tax Invoice / Customer Bill.
 * Strictly customer-facing: NEVER prints cost prices, profit, or markup %.
 */
export function buildInvoiceHtml({
  sale,
  currency = DEFAULT_CURRENCY,
  businessProfile = {},
}) {
  const bizName = String(businessProfile?.name || '').trim();
  const bizPhone = String(businessProfile?.phone || '').trim();
  const bizAddress = String(businessProfile?.address || '').trim();
  const bizGstin = String(businessProfile?.gstin || '').trim();

  const custName = String(sale?.customerName || '').trim();
  const custPhone = String(sale?.customerPhone || '').trim();
  const custAddress = String(sale?.customerAddress || '').trim();
  const custGstin = String(sale?.customerGstin || '').trim();
  const hasCustomer = Boolean(custName || custPhone || custAddress || custGstin);

  const money = (amount) => escapeHtml(formatCurrency(amount, currency));
  const items = Array.isArray(sale?.items) ? sale.items : [];
  const docTitle = sale?.gstEnabled ? 'TAX INVOICE' : 'CUSTOMER BILL';
  const isVoided = sale?.status === 'voided';
  const isInclusiveGst = Boolean(sale?.gstEnabled && sale?.gstInclusive);
  const gstFactor = isInclusiveGst
    ? 1 + Math.max(0, Number(sale?.gstRate) || 0) / 100
    : 1;
  const rawDiscount = Number(sale?.discountAmount) || 0;
  const displaySubtotal = isInclusiveGst
    ? rawDiscount === 0
      ? Number(sale?.taxableAmount) || 0
      : round2((Number(sale?.subtotal) || 0) / gstFactor)
    : Number(sale?.subtotal) || 0;
  const displayDiscount = isInclusiveGst
    ? round2(Math.max(0, displaySubtotal - (Number(sale?.taxableAmount) || 0)))
    : rawDiscount;

  let remDisplaySubtotal = displaySubtotal;
  const rowsHtml = items
    .map((item, idx) => {
      const qty = Math.max(1, Number(item.qty) || 1);
      const isLast = idx === items.length - 1;
      const lineAmount = isInclusiveGst
        ? isLast
          ? round2(Math.max(0, remDisplaySubtotal))
          : round2((Number(item.lineTotal) || 0) / gstFactor)
        : Number(item.lineTotal) || 0;
      if (isInclusiveGst) {
        remDisplaySubtotal = round2(remDisplaySubtotal - lineAmount);
      }
      const unitRate = isInclusiveGst
        ? round2(lineAmount / qty)
        : Number(item.soldPrice) || 0;
      return `
      <tr class="item-row">
        <td class="col-idx">${idx + 1}</td>
        <td class="col-item">
          <div class="item-name">${escapeHtml(item.productName)}</div>
          <div class="item-meta">
            ${escapeHtml(item.sku || '')}${item.specs ? ` &middot; ${escapeHtml(item.specs)}` : ''}
          </div>
        </td>
        <td class="col-num">${escapeHtml(qty)}</td>
        <td class="col-num">${money(unitRate)}</td>
        <td class="col-num col-total">${money(lineAmount)}</td>
      </tr>
    `;
    })
    .join('');

  const halfRate = Math.round(((Number(sale?.gstRate) || 0) / 2) * 100) / 100;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(sale?.invoiceNumber || docTitle)}</title>
  <style>
    @page {
      size: A4;
      margin: 14mm 12mm;
      background: #F7F5F0;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #F7F5F0;
      color: #1C1917;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      padding: 20px 22px 26px;
    }
    .header {
      width: 100%;
      border-collapse: collapse;
      border-bottom: 1.5px solid rgba(28, 25, 23, 0.14);
      margin-bottom: 18px;
    }
    .header td {
      vertical-align: top;
      padding-bottom: 14px;
    }
    .brand-name {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.4px;
      margin-bottom: 3px;
    }
    .brand-meta {
      font-size: 11px;
      color: #57534E;
      line-height: 1.5;
    }
    .meta-right {
      text-align: right;
      white-space: nowrap;
    }
    .doc-badge {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.4px;
      text-transform: uppercase;
      color: #1C1917;
      border: 1px solid rgba(28, 25, 23, 0.2);
      background: #FFFFFF;
      padding: 4px 10px;
      border-radius: 999px;
    }
    .void-stamp {
      display: inline-block;
      margin-top: 6px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.2px;
      color: #DC2626;
      border: 1px solid rgba(220, 38, 38, 0.4);
      background: rgba(220, 38, 38, 0.08);
      padding: 3px 8px;
      border-radius: 6px;
    }
    .inv-num {
      font-size: 14px;
      font-weight: 700;
      margin-top: 8px;
      font-variant-numeric: tabular-nums;
    }
    .inv-date {
      font-size: 11px;
      color: #57534E;
      margin-top: 2px;
    }
    .info-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 18px;
    }
    .info-grid td {
      vertical-align: top;
      padding: 12px 14px;
      background: #FFFFFF;
      border: 1px solid rgba(28, 25, 23, 0.09);
      border-radius: 10px;
    }
    .info-spacer {
      width: 12px;
      background: transparent !important;
      border: none !important;
      padding: 0 !important;
    }
    .label {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      color: #78716C;
      margin-bottom: 5px;
    }
    .info-primary {
      font-size: 13px;
      font-weight: 700;
      margin-bottom: 2px;
    }
    .info-text {
      font-size: 11px;
      color: #57534E;
      line-height: 1.45;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      background: #FFFFFF;
      border: 1px solid rgba(28, 25, 23, 0.09);
      margin-bottom: 16px;
    }
    .items-table th {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
      color: #78716C;
      background: #F1EDE6;
      padding: 9px 11px;
      text-align: left;
      border-bottom: 1px solid rgba(28, 25, 23, 0.1);
    }
    .items-table th.col-num {
      text-align: right;
    }
    .item-row {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .items-table td {
      padding: 10px 11px;
      border-bottom: 1px solid rgba(28, 25, 23, 0.07);
      vertical-align: top;
      font-size: 12px;
    }
    .col-idx {
      width: 28px;
      color: #78716C;
      font-variant-numeric: tabular-nums;
    }
    .item-name {
      font-weight: 700;
      color: #1C1917;
      font-size: 12.5px;
    }
    .item-meta {
      font-size: 10.5px;
      color: #78716C;
      margin-top: 2px;
    }
    .col-num {
      text-align: right;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      color: #57534E;
    }
    .col-total {
      font-weight: 700;
      color: #1C1917;
    }
    .summary-wrap {
      width: 100%;
      border-collapse: collapse;
    }
    .summary-wrap td {
      vertical-align: top;
    }
    .note-box {
      padding-right: 18px;
      font-size: 11px;
      color: #57534E;
      line-height: 1.5;
    }
    .totals-box {
      width: 260px;
      background: #FFFFFF;
      border: 1px solid rgba(28, 25, 23, 0.09);
      padding: 12px 14px;
    }
    .total-line {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 6px;
    }
    .total-line td {
      font-size: 11.5px;
      color: #57534E;
      padding: 2px 0;
    }
    .total-line td.val {
      text-align: right;
      font-variant-numeric: tabular-nums;
      color: #1C1917;
      font-weight: 600;
    }
    .grand-row {
      border-top: 1.5px solid rgba(28, 25, 23, 0.14);
      margin-top: 6px;
      padding-top: 8px;
    }
    .grand-row td {
      font-size: 14px;
      font-weight: 700;
      color: #1C1917;
      padding-top: 8px;
    }
    .footer {
      width: 100%;
      border-collapse: collapse;
      border-top: 1px solid rgba(28, 25, 23, 0.12);
      margin-top: 26px;
    }
    .footer td {
      padding-top: 10px;
      font-size: 10px;
      color: #78716C;
    }
    .footer-right {
      text-align: right;
    }
  </style>
</head>
<body>
  <div class="page">
    <table class="header" cellspacing="0" cellpadding="0">
      <tr>
        <td>
          ${bizName ? `<div class="brand-name">${escapeHtml(bizName)}</div>` : ''}
          <div class="brand-meta">
            ${[bizPhone, bizAddress].filter(Boolean).map(escapeHtml).join(' &middot; ')}
            ${bizGstin ? `<br/>GSTIN: ${escapeHtml(bizGstin)}` : ''}
          </div>
        </td>
        <td class="meta-right">
          <span class="doc-badge">${docTitle}</span>
          ${isVoided ? '<div><span class="void-stamp">VOIDED</span></div>' : ''}
          <div class="inv-num">${escapeHtml(sale?.invoiceNumber || '')}</div>
          <div class="inv-date">${escapeHtml(formatInvoiceDate(sale?.soldAt))}</div>
        </td>
      </tr>
    </table>

    <table class="info-grid" cellspacing="0" cellpadding="0">
      <tr>
        <td style="width: 58%;">
          <div class="label">Billed To</div>
          ${
            hasCustomer
              ? `
                ${custName ? `<div class="info-primary">${escapeHtml(custName)}</div>` : ''}
                <div class="info-text">
                  ${[custPhone, custAddress].filter(Boolean).map(escapeHtml).join('<br/>')}
                  ${custGstin ? `<br/>GSTIN: ${escapeHtml(custGstin)}` : ''}
                </div>
              `
              : `<div class="info-text">Walk-in Customer</div>`
          }
        </td>
        <td class="info-spacer"></td>
        <td>
          <div class="label">Payment</div>
          <div class="info-primary">${escapeHtml(sale?.paymentStatus || 'Paid')}</div>
          <div class="info-text">Mode: ${escapeHtml(sale?.paymentMode || 'UPI')}</div>
        </td>
      </tr>
    </table>

    <table class="items-table" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th class="col-idx">#</th>
          <th>Fixture</th>
          <th class="col-num">Qty</th>
          <th class="col-num">Rate</th>
          <th class="col-num">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <table class="summary-wrap" cellspacing="0" cellpadding="0">
      <tr>
        <td class="note-box">
          ${
            sale?.note
              ? `<div class="label">Notes</div><div>${escapeHtml(sale.note)}</div>`
              : ''
          }
        </td>
        <td class="totals-box">
          <table class="total-line" cellspacing="0" cellpadding="0">
            <tr>
              <td>Subtotal</td>
              <td class="val">${money(displaySubtotal)}</td>
            </tr>
            ${
              displayDiscount > 0
                ? `<tr><td>Discount${sale?.discountType === 'percent' ? ` (${escapeHtml(sale.discountValue)}%)` : ''}</td><td class="val">−${money(displayDiscount)}</td></tr>`
                : ''
            }
            ${
              sale?.gstEnabled
                ? `
                  <tr><td>Taxable Value</td><td class="val">${money(sale.taxableAmount)}</td></tr>
                  ${
                    sale.isInterstate
                      ? `<tr><td>IGST (${escapeHtml(sale.gstRate)}%)</td><td class="val">${money(sale.igstAmount)}</td></tr>`
                      : `
                        <tr><td>CGST (${escapeHtml(halfRate)}%)</td><td class="val">${money(sale.cgstAmount)}</td></tr>
                        <tr><td>SGST (${escapeHtml(halfRate)}%)</td><td class="val">${money(sale.sgstAmount)}</td></tr>
                      `
                  }
                `
                : ''
            }
            <tr class="grand-row">
              <td>Grand Total</td>
              <td class="val">${money(sale?.grandTotal)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <table class="footer" cellspacing="0" cellpadding="0">
      <tr>
        <td>${escapeHtml([bizName, bizPhone].filter(Boolean).join(' · ') || 'Thank you for your business!')}</td>
        <td class="footer-right">Thank you for choosing ${escapeHtml(bizName || 'us')}</td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

export async function exportInvoicePdf(options) {
  const html = buildInvoiceHtml(options);
  const { uri, base64 } = await Print.printToFileAsync({
    html,
    base64: true,
  });

  let shareUri = uri;
  if (base64) {
    const fileName = buildInvoiceFileName(options.sale, options.businessProfile);
    const targetFile = new File(Paths.cache, fileName);
    targetFile.create({ intermediates: true, overwrite: true });
    await targetFile.write(base64, { encoding: 'base64' });
    shareUri = targetFile.uri;
  }

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(shareUri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Share Invoice PDF',
    UTI: 'com.adobe.pdf',
  });

  return { uri: shareUri };
}

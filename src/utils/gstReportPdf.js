import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { DEFAULT_CURRENCY, formatCurrency } from './constants';
import { escapeHtml } from './catalogPdf';

function toSlug(value) {
  return String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function buildGstFileName(quarter, kind = 'Summary', ext = 'pdf', businessProfile = {}) {
  const brand = toSlug(businessProfile?.name?.split(/\s+/)[0]) || 'LUMINA';
  const qSlug = toSlug(quarter?.shortLabel || quarter?.label || 'GST');
  const kSlug = toSlug(kind) || 'Report';
  return `${brand}-${qSlug}-${kSlug}.${ext}`;
}

export function buildGstReportHtml({
  report,
  currency = DEFAULT_CURRENCY,
  businessProfile = {},
}) {
  const bizName = String(businessProfile?.name || '').trim() || 'LUMINA';
  const bizPhone = String(businessProfile?.phone || '').trim();
  const bizAddress = String(businessProfile?.address || '').trim();
  const bizGstin = String(businessProfile?.gstin || '').trim();
  const money = (amount) => escapeHtml(formatCurrency(amount, currency));

  const itemRows =
    report.itemSummary.length > 0
      ? report.itemSummary
          .map(
            (item, idx) => `
        <tr class="row">
          <td class="idx">${idx + 1}</td>
          <td>
            <div class="item-name">${escapeHtml(item.productName)}</div>
            <div class="item-sku">${escapeHtml(item.sku || '')}${item.category ? ` &middot; ${escapeHtml(item.category)}` : ''}</div>
          </td>
          <td class="num">${escapeHtml(item.soldQty)}</td>
          <td class="num">${escapeHtml(item.purchasedQty)}</td>
          <td class="num">${money(item.salesTaxable)}</td>
          <td class="num">${money(item.outputGst)}</td>
          <td class="num">${money(item.inputGst)}</td>
        </tr>`
          )
          .join('')
      : `<tr><td colspan="7" class="empty">No sales or purchases recorded in this quarter.</td></tr>`;

  const rateRows =
    report.rateBreakdown.length > 0
      ? report.rateBreakdown
          .map(
            (r) => `
        <tr>
          <td>${escapeHtml(r.rate)}% GST</td>
          <td class="num">${escapeHtml(r.count)}</td>
          <td class="num">${money(r.taxable)}</td>
          <td class="num">${money(r.cgst)}</td>
          <td class="num">${money(r.sgst)}</td>
          <td class="num">${money(r.igst)}</td>
          <td class="num strong">${money(r.totalGst)}</td>
        </tr>`
          )
          .join('')
      : `<tr><td colspan="7" class="empty">No GST-enabled sales in this quarter.</td></tr>`;

  const netLabel =
    report.netGstPayable >= 0 ? 'Net GST Payable' : 'Excess ITC Credit';
  const netAbs = Math.abs(report.netGstPayable);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(report.quarter.label)} GST Summary</title>
  <style>
    @page { size: A4; margin: 13mm 11mm; background: #F7F5F0; }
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
    .page { padding: 18px 20px 24px; }
    .header { width: 100%; border-collapse: collapse; border-bottom: 1.5px solid rgba(28,25,23,0.14); margin-bottom: 16px; }
    .header td { vertical-align: top; padding-bottom: 12px; }
    .brand { font-size: 19px; font-weight: 700; letter-spacing: -0.3px; margin-bottom: 3px; }
    .brand-meta { font-size: 10.5px; color: #57534E; line-height: 1.45; }
    .right { text-align: right; white-space: nowrap; }
    .badge { display: inline-block; font-size: 9.5px; font-weight: 700; letter-spacing: 1.3px; text-transform: uppercase; border: 1px solid rgba(28,25,23,0.2); background: #FFF; padding: 3px 9px; border-radius: 999px; }
    .q-title { font-size: 14px; font-weight: 700; margin-top: 7px; }
    .q-range { font-size: 10.5px; color: #57534E; margin-top: 2px; }
    .kpi-grid { width: 100%; border-collapse: separate; border-spacing: 8px 0; margin: 0 -8px 16px; }
    .kpi { background: #FFF; border: 1px solid rgba(28,25,23,0.1); border-radius: 10px; padding: 11px 12px; vertical-align: top; }
    .kpi-label { font-size: 9px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #78716C; margin-bottom: 4px; }
    .kpi-val { font-size: 16px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .kpi-sub { font-size: 10px; color: #57534E; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .section-title { font-size: 10px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; color: #57534E; margin: 14px 0 6px; }
    table.data { width: 100%; border-collapse: collapse; background: #FFF; border: 1px solid rgba(28,25,23,0.1); margin-bottom: 10px; }
    table.data th { background: #F1EDE6; font-size: 9px; font-weight: 700; letter-spacing: 0.7px; text-transform: uppercase; color: #78716C; padding: 8px 9px; text-align: left; border-bottom: 1px solid rgba(28,25,23,0.1); }
    table.data th.num, table.data td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    table.data td { padding: 8px 9px; font-size: 11px; border-bottom: 1px solid rgba(28,25,23,0.06); vertical-align: top; }
    .idx { width: 24px; color: #78716C; }
    .item-name { font-weight: 700; font-size: 11.5px; }
    .item-sku { font-size: 9.5px; color: #78716C; margin-top: 1px; }
    .strong { font-weight: 700; }
    .row { break-inside: avoid; page-break-inside: avoid; }
    .empty { text-align: center; color: #78716C; padding: 14px !important; }
    .note { font-size: 9.5px; color: #78716C; margin-top: 14px; border-top: 1px solid rgba(28,25,23,0.12); padding-top: 8px; }
  </style>
</head>
<body>
  <div class="page">
    <table class="header" cellspacing="0" cellpadding="0">
      <tr>
        <td>
          <div class="brand">${escapeHtml(bizName)}</div>
          <div class="brand-meta">
            ${[bizPhone, bizAddress].filter(Boolean).map(escapeHtml).join(' &middot; ')}
            ${bizGstin ? `<br/>GSTIN: ${escapeHtml(bizGstin)}` : ''}
          </div>
        </td>
        <td class="right">
          <span class="badge">Quarterly GST Summary</span>
          <div class="q-title">${escapeHtml(report.quarter.label)}</div>
          <div class="q-range">${escapeHtml(report.quarter.rangeLabel)}</div>
        </td>
      </tr>
    </table>

    <table class="kpi-grid" cellspacing="0" cellpadding="0">
      <tr>
        <td class="kpi" style="width:25%;">
          <div class="kpi-label">Output GST (Sales)</div>
          <div class="kpi-val">${money(report.gstSales.totalGst)}</div>
          <div class="kpi-sub">${escapeHtml(report.gstSales.count)} GST bills &middot; ${escapeHtml(report.gstSales.units)} units</div>
        </td>
        <td class="kpi" style="width:25%;">
          <div class="kpi-label">Input GST (ITC)</div>
          <div class="kpi-val">${money(report.purchaseTax.totalGst)}</div>
          <div class="kpi-sub">${escapeHtml(report.purchaseTax.count)} GST bills &middot; ${escapeHtml(report.purchaseTax.units)} units</div>
        </td>
        <td class="kpi" style="width:25%;">
          <div class="kpi-label">${escapeHtml(netLabel)}</div>
          <div class="kpi-val">${money(netAbs)}</div>
          <div class="kpi-sub">CGST ${money(report.netCgst)} &middot; SGST ${money(report.netSgst)}</div>
        </td>
        <td class="kpi" style="width:25%;">
          <div class="kpi-label">Sold Turnover</div>
          <div class="kpi-val">${money(report.displayedTurnover)}</div>
          <div class="kpi-sub">${escapeHtml(report.displayedUnitsSold)} units ${report.includeNonGstSales ? '(incl. Non-GST)' : '(GST only)'}</div>
        </td>
      </tr>
    </table>

    <div class="section-title">Sales Breakdown (B2B / B2C / Non-GST)</div>
    <table class="data" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th>Segment</th>
          <th class="num">Bills</th>
          <th class="num">Units</th>
          <th class="num">Taxable</th>
          <th class="num">CGST</th>
          <th class="num">SGST</th>
          <th class="num">IGST</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>B2B (With GSTIN)</td>
          <td class="num">${escapeHtml(report.b2bSales.count)}</td>
          <td class="num">${escapeHtml(report.b2bSales.units)}</td>
          <td class="num">${money(report.b2bSales.taxable)}</td>
          <td class="num">${money(report.b2bSales.cgst)}</td>
          <td class="num">${money(report.b2bSales.sgst)}</td>
          <td class="num">${money(report.b2bSales.igst)}</td>
        </tr>
        <tr>
          <td>B2C (No GSTIN)</td>
          <td class="num">${escapeHtml(report.b2cSales.count)}</td>
          <td class="num">${escapeHtml(report.b2cSales.units)}</td>
          <td class="num">${money(report.b2cSales.taxable)}</td>
          <td class="num">${money(report.b2cSales.cgst)}</td>
          <td class="num">${money(report.b2cSales.sgst)}</td>
          <td class="num">${money(report.b2cSales.igst)}</td>
        </tr>
        <tr>
          <td>Non-GST Bills (Info)</td>
          <td class="num">${escapeHtml(report.nonGstSales.count)}</td>
          <td class="num">${escapeHtml(report.nonGstSales.units)}</td>
          <td class="num">${money(report.nonGstSales.taxable)}</td>
          <td class="num">${money(0)}</td>
          <td class="num">${money(0)}</td>
          <td class="num">${money(0)}</td>
        </tr>
      </tbody>
    </table>

    <div class="section-title">GST Rate Summary (Outward GST Supplies)</div>
    <table class="data" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th>Rate</th>
          <th class="num">Bills</th>
          <th class="num">Taxable</th>
          <th class="num">CGST</th>
          <th class="num">SGST</th>
          <th class="num">IGST</th>
          <th class="num">Total GST</th>
        </tr>
      </thead>
      <tbody>${rateRows}</tbody>
    </table>

    <div class="section-title">Item-wise Sold &amp; Purchased Summary ${report.includeNonGstSales ? '(Includes Non-GST Sales)' : '(GST Sales + All Purchases)'}</div>
    <table class="data" cellspacing="0" cellpadding="0">
      <thead>
        <tr>
          <th class="idx">#</th>
          <th>Fixture</th>
          <th class="num">Sold Qty</th>
          <th class="num">Purchased</th>
          <th class="num">Sales Taxable</th>
          <th class="num">Output GST</th>
          <th class="num">Input ITC</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>

    <div class="note">
      Prepared from recorded sales and supplier purchase bills in ${escapeHtml(bizName)}. Verify figures with your CA before filing GSTR-1 / GSTR-3B (QRMP).
    </div>
  </div>
</body>
</html>`;
}

export async function exportGstReportPdf({ report, currency, businessProfile }) {
  const html = buildGstReportHtml({ report, currency, businessProfile });
  const { uri, base64 } = await Print.printToFileAsync({
    html,
    base64: true,
  });

  let shareUri = uri;
  if (base64) {
    const fileName = buildGstFileName(
      report.quarter,
      'GST-Summary',
      'pdf',
      businessProfile
    );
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
    dialogTitle: `Share ${report.quarter.label} GST PDF`,
    UTI: 'com.adobe.pdf',
  });

  return { uri: shareUri };
}

export async function exportGstCsvFile({
  csvContent,
  quarter,
  kind,
  businessProfile,
  dialogTitle,
}) {
  const fileName = buildGstFileName(quarter, kind, 'csv', businessProfile);
  const targetFile = new File(Paths.cache, fileName);
  targetFile.create({ intermediates: true, overwrite: true });
  await targetFile.write(csvContent);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(targetFile.uri, {
    mimeType: 'text/csv',
    dialogTitle: dialogTitle || `Share ${kind} CSV`,
    UTI: 'public.comma-separated-values-text',
  });

  return { uri: targetFile.uri };
}

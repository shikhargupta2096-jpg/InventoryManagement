import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import {
  DEFAULT_CURRENCY,
  DEFAULT_QUOTE_MARKUP,
  formatCurrency,
  getColorTempMeta,
  hexToRgba,
} from './constants';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function applyMarkupPercent(amount, markupPercent = DEFAULT_QUOTE_MARKUP) {
  const base = Number(amount) || 0;
  const pct = Math.max(0, Math.min(500, Number(markupPercent) || 0));
  return Math.round(base * (1 + pct / 100) * 100) / 100;
}

function getFixtureSvg(category) {
  const key = String(category || '').toLowerCase();
  const stroke = '#57534E';

  if (key.includes('chandelier')) {
    return `<svg width="46" height="46" viewBox="0 0 48 48" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"><line x1="24" y1="6" x2="24" y2="18"/><line x1="8" y1="22" x2="40" y2="22"/><circle cx="13" cy="26" r="3.5"/><circle cx="24" cy="26" r="3.5"/><circle cx="35" cy="26" r="3.5"/><path d="M16 18h16"/></svg>`;
  }
  if (key.includes('bulb')) {
    return `<svg width="42" height="42" viewBox="0 0 48 48" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"><path d="M18 30c0-3-4-5.5-4-11a10 10 0 1 1 20 0c0 5.5-4 8-4 11"/><line x1="19" y1="34" x2="29" y2="34"/><line x1="21" y1="38" x2="27" y2="38"/><line x1="24" y1="21" x2="24" y2="29"/></svg>`;
  }
  if (key.includes('sconce') || key.includes('wall')) {
    return `<svg width="42" height="42" viewBox="0 0 48 48" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"><rect x="12" y="14" width="6" height="20" rx="2"/><path d="M18 24h8"/><path d="M26 16h10l-2 16h-8z"/></svg>`;
  }
  if (key.includes('strip') || key.includes('led')) {
    return `<svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"><path d="M10 18h20a6 6 0 0 1 0 12H18a6 6 0 0 0 0 12h20"/><circle cx="14" cy="18" r="1.2" fill="${stroke}"/><circle cx="22" cy="18" r="1.2" fill="${stroke}"/><circle cx="26" cy="30" r="1.2" fill="${stroke}"/><circle cx="32" cy="42" r="1.2" fill="${stroke}"/></svg>`;
  }
  if (key.includes('accessory') || key.includes('driver')) {
    return `<svg width="42" height="42" viewBox="0 0 48 48" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"><rect x="12" y="16" width="24" height="16" rx="3"/><line x1="18" y1="24" x2="24" y2="24"/><circle cx="30" cy="24" r="2.2"/><line x1="16" y1="12" x2="16" y2="16"/><line x1="32" y1="12" x2="32" y2="16"/></svg>`;
  }
  return `<svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"><line x1="24" y1="6" x2="24" y2="15"/><path d="M13 30a11 11 0 0 1 22 0H13z"/><path d="M21 30a3 3 0 0 0 6 0"/></svg>`;
}

function renderCardHtml(item, { currency, showPrices, markupPercent }) {
  const tempMeta = getColorTempMeta(item.colorTemp);
  const glowHex = tempMeta ? tempMeta.glowColor || tempMeta.color : null;
  const gradientBg = glowHex
    ? `linear-gradient(to bottom, rgba(241, 237, 230, 0) 0%, ${hexToRgba(glowHex, 0.24)} 100%)`
    : 'none';

  const specPieces = [];
  if (item.wattage) {
    specPieces.push(`<span>${escapeHtml(item.wattage)}</span>`);
  }
  if (tempMeta) {
    specPieces.push(
      `<span class="temp-spec"><span class="temp-dot" style="background:${escapeHtml(tempMeta.color)};"></span>${escapeHtml(tempMeta.label)}${tempMeta.tone ? ` (${escapeHtml(tempMeta.tone)})` : ''}</span>`
    );
  }
  if (item.finish) {
    specPieces.push(`<span>${escapeHtml(item.finish)}</span>`);
  }

  const customerPrice = applyMarkupPercent(item.price, markupPercent);
  const mediaHtml = item.imageUrl
    ? `<img class="photo" src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.name)}" />`
    : `<div class="glow" style="background:${gradientBg};"></div><div class="silhouette">${getFixtureSvg(item.category)}</div>`;

  // Strictly customer-facing: photo/placeholder, name, SKU, specs, and optional marked-up price.
  // Never prints stock counts, cost prices, markup %, or out-of-stock labels.
  return `
    <div class="card">
      <div class="media">
        ${mediaHtml}
        ${glowHex ? `<div class="kelvin-bar" style="background:${escapeHtml(glowHex)};"></div>` : ''}
      </div>
      <div class="body">
        <div class="name">${escapeHtml(item.name)}</div>
        <div class="sku">${escapeHtml(item.sku)}</div>
        ${specPieces.length > 0 ? `<div class="specs">${specPieces.join('<span class="dot">&middot;</span>')}</div>` : ''}
        ${
          showPrices
            ? `<div class="price-row"><span class="price-label">Price</span><span class="price-value">${escapeHtml(formatCurrency(customerPrice, currency))}</span></div>`
            : ''
        }
      </div>
    </div>
  `;
}

function formatCatalogDate(date = new Date()) {
  try {
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function buildCatalogHtml({
  products = [],
  currency = DEFAULT_CURRENCY,
  showPrices = true,
  markupPercent = DEFAULT_QUOTE_MARKUP,
  businessProfile = {},
  dateLabel,
}) {
  const safeName = String(businessProfile?.name || '').trim();
  const safePhone = String(businessProfile?.phone || '').trim();
  const safeAddress = String(businessProfile?.address || '').trim();
  const contactLine = [safePhone, safeAddress].filter(Boolean).join(' · ');
  const footerBrand = [safeName, safePhone].filter(Boolean).join(' · ');
  const displayDate = dateLabel || formatCatalogDate();

  const grouped = [];
  const bucketMap = new Map();
  for (const item of products) {
    const cat = String(item.category || 'Lighting').trim() || 'Lighting';
    if (!bucketMap.has(cat)) {
      const bucket = { category: cat, items: [] };
      bucketMap.set(cat, bucket);
      grouped.push(bucket);
    }
    bucketMap.get(cat).items.push(item);
  }

  const subtitleCategory =
    grouped.length === 1 ? grouped[0].category : 'Lighting Collection';
  const countLabel = `${products.length} ${products.length === 1 ? 'Fixture' : 'Fixtures'}`;

  const sectionsHtml = grouped
    .map(({ category, items }) => {
      const rows = [];
      for (let i = 0; i < items.length; i += 2) {
        const left = renderCardHtml(items[i], {
          currency,
          showPrices,
          markupPercent,
        });
        const right = items[i + 1]
          ? renderCardHtml(items[i + 1], {
              currency,
              showPrices,
              markupPercent,
            })
          : '<div class="card-spacer"></div>';
        rows.push(
          `<tr class="grid-row"><td class="grid-cell">${left}</td><td class="grid-cell">${right}</td></tr>`
        );
      }

      return `
        <section class="section">
          <div class="section-head">
            <span class="section-title">${escapeHtml(category)}</span>
            <span class="section-count">${items.length} ${items.length === 1 ? 'item' : 'items'}</span>
          </div>
          <table class="grid-table" cellspacing="0" cellpadding="0">
            <tbody>${rows.join('')}</tbody>
          </table>
        </section>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(safeName || subtitleCategory)} Catalog</title>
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
      padding: 18px 20px 24px;
    }
    .header {
      width: 100%;
      border-collapse: collapse;
      border-bottom: 1.5px solid rgba(28, 25, 23, 0.14);
      margin-bottom: 20px;
    }
    .header td {
      vertical-align: bottom;
      padding-bottom: 14px;
    }
    .brand-name {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.4px;
      color: #1C1917;
      margin: 0 0 3px 0;
    }
    .brand-contact {
      font-size: 11px;
      color: #57534E;
      line-height: 1.45;
      margin: 0;
    }
    .subtitle {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.4px;
      text-transform: uppercase;
      color: #78716C;
      margin-top: 10px;
    }
    .meta-right {
      text-align: right;
      white-space: nowrap;
    }
    .meta-kicker {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 1.3px;
      text-transform: uppercase;
      color: #78716C;
    }
    .meta-date {
      font-size: 11px;
      color: #57534E;
      margin-top: 3px;
      font-variant-numeric: tabular-nums;
    }
    .section {
      margin-bottom: 22px;
    }
    .section-head {
      display: table;
      width: 100%;
      border-bottom: 1px solid rgba(28, 25, 23, 0.1);
      padding-bottom: 5px;
      margin-bottom: 10px;
      break-after: avoid;
      page-break-after: avoid;
    }
    .section-title {
      display: table-cell;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1.4px;
      text-transform: uppercase;
      color: #1C1917;
    }
    .section-count {
      display: table-cell;
      text-align: right;
      font-size: 10.5px;
      color: #78716C;
      font-variant-numeric: tabular-nums;
    }
    .grid-table {
      width: 100%;
      table-layout: fixed;
      border-collapse: separate;
      border-spacing: 10px 12px;
      margin: -10px -10px 0;
    }
    .grid-row {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .grid-cell {
      width: 50%;
      vertical-align: top;
      padding: 0;
    }
    .card {
      background: #FFFFFF;
      border: 1px solid rgba(28, 25, 23, 0.09);
      border-radius: 12px;
      overflow: hidden;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .card-spacer {
      display: block;
    }
    .media {
      position: relative;
      height: 116px;
      background: #F1EDE6;
      border-bottom: 1px solid rgba(28, 25, 23, 0.07);
      text-align: center;
      overflow: hidden;
    }
    .glow {
      position: absolute;
      top: 0; right: 0; bottom: 0; left: 0;
    }
    .silhouette {
      position: relative;
      padding-top: 34px;
    }
    .photo {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .kelvin-bar {
      position: absolute;
      left: 0; right: 0; bottom: 0;
      height: 3px;
    }
    .body {
      padding: 12px 13px;
    }
    .name {
      font-size: 13.5px;
      font-weight: 700;
      color: #1C1917;
      line-height: 1.32;
      letter-spacing: -0.15px;
    }
    .sku {
      font-size: 10.5px;
      color: #78716C;
      margin-top: 2px;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.2px;
    }
    .specs {
      font-size: 11px;
      color: #57534E;
      line-height: 1.45;
      margin-top: 6px;
    }
    .dot {
      color: #A8A29E;
      margin: 0 5px;
    }
    .temp-spec {
      white-space: nowrap;
    }
    .temp-dot {
      display: inline-block;
      width: 6.5px;
      height: 6.5px;
      border-radius: 50%;
      border: 0.5px solid rgba(28, 25, 23, 0.24);
      margin-right: 4px;
      vertical-align: middle;
    }
    .price-row {
      display: table;
      width: 100%;
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid rgba(28, 25, 23, 0.08);
    }
    .price-label {
      display: table-cell;
      font-size: 10.5px;
      color: #78716C;
      vertical-align: middle;
    }
    .price-value {
      display: table-cell;
      text-align: right;
      font-size: 14px;
      font-weight: 700;
      color: #1C1917;
      font-variant-numeric: tabular-nums;
      vertical-align: middle;
    }
    .footer {
      width: 100%;
      border-collapse: collapse;
      border-top: 1px solid rgba(28, 25, 23, 0.12);
      margin-top: 22px;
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
          ${safeName ? `<div class="brand-name">${escapeHtml(safeName)}</div>` : ''}
          ${contactLine ? `<div class="brand-contact">${escapeHtml(contactLine)}</div>` : ''}
          <div class="subtitle">${escapeHtml(subtitleCategory)} &middot; ${escapeHtml(countLabel)}</div>
        </td>
        <td class="meta-right">
          <div class="meta-kicker">Customer Catalog</div>
          <div class="meta-date">${escapeHtml(displayDate)}</div>
        </td>
      </tr>
    </table>

    ${sectionsHtml}

    <table class="footer" cellspacing="0" cellpadding="0">
      <tr>
        <td>${escapeHtml(footerBrand || 'Product Catalog')}</td>
        <td class="footer-right">Specifications subject to finish</td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

function toSlug(value) {
  return String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function buildCatalogFileName({ products = [], businessProfile = {} } = {}) {
  const brand = toSlug(businessProfile?.name?.split(/\s+/)[0]) || 'Lighting';
  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))];
  const scope = categories.length === 1 ? toSlug(categories[0]) : 'Collection';
  return `${brand}-${scope || 'Catalog'}-Catalog.pdf`;
}

export async function exportCatalogPdf(options) {
  const html = buildCatalogHtml(options);
  // Request base64 because expo-print writes to the host cacheDir/Print folder,
  // which expo-sharing's FilePermissionService rejects in Expo Go on Android.
  const { uri, base64 } = await Print.printToFileAsync({
    html,
    base64: true,
  });

  let shareUri = uri;
  if (base64) {
    const fileName = buildCatalogFileName(options);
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
    dialogTitle: 'Share Catalog PDF',
    UTI: 'com.adobe.pdf',
  });

  return { uri: shareUri };
}

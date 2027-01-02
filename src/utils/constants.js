// Change this single constant to switch default currency app-wide
export const DEFAULT_CURRENCY = '₹';

// Default customer quote markup percentage (e.g. 70 = +70%)
export const DEFAULT_QUOTE_MARKUP = 70;

// Default showroom branding printed on customer catalog PDFs (editable in Settings)
export const DEFAULT_BUSINESS_PROFILE = {
  name: 'LUMINA The Designer Light Store',
  phone: '+91 8317036078',
  address: 'Ram Nagar Colony Lakhimpur Kheri',
  gstin: '',
};

export const CURRENCIES = [
  { key: '₹', label: '₹ INR', locale: 'en-IN' },
  { key: '$', label: '$ USD', locale: 'en-US' },
  { key: '€', label: '€ EUR', locale: 'en-IE' },
];

export const CATEGORIES = [
  { key: 'Bulb', label: 'Bulb', icon: 'bulb-outline' },
  { key: 'Fixture', label: 'Fixture', icon: 'sunny-outline' },
  { key: 'Chandelier', label: 'Chandelier', icon: 'sparkles-outline' },
  { key: 'Wall Sconce', label: 'Wall Sconce', icon: 'flashlight-outline' },
  { key: 'LED Strip', label: 'LED Strip', icon: 'options-outline' },
  { key: 'Accessory', label: 'Accessory', icon: 'hardware-chip-outline' },
];

export const CATEGORY_ICON_OPTIONS = [
  'bulb-outline',
  'sunny-outline',
  'sparkles-outline',
  'flashlight-outline',
  'options-outline',
  'hardware-chip-outline',
  'pricetag-outline',
  'flame-outline',
  'flash-outline',
  'cube-outline',
  'grid-outline',
  'prism-outline',
  'radio-button-on-outline',
  'star-outline',
  'layers-outline',
  'color-wand-outline',
];

export const COLOR_TEMPS = [
  { key: '2700K', label: '2700K', tone: 'Warm', color: '#FFB84D', glowColor: '#F59E0B' },
  { key: '3000K', label: '3000K', tone: 'Soft', color: '#FFD485', glowColor: '#FBBF24' },
  { key: '4000K', label: '4000K', tone: 'Neutral', color: '#F4F1E4', glowColor: '#CFC79F' },
  { key: '5000K', label: '5000K', tone: 'Daylight', color: '#DDEFFE', glowColor: '#7EC4F8' },
  { key: '6500K', label: '6500K', tone: 'Cool', color: '#93C5FD', glowColor: '#60A5FA' },
];

export function hexToRgba(hex, alpha = 1) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return `rgba(212, 212, 216, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getReorderProgress(stock, minStock = 5) {
  const qty = Math.max(0, Number(stock) || 0);
  const threshold = Math.max(1, Number(minStock) || 1);
  // Threshold sits cleanly at 50% of the bar
  const ratio = Math.min(1, qty / (threshold * 2));
  return { ratio, percent: Math.round(ratio * 100) };
}

export const FINISH_PRESETS = [
  'Matte Black',
  'Brushed Brass',
  'Chrome',
  'Antique Gold',
  'White',
  'Clear Glass',
];

export function formatCurrency(amount, currencySymbol = DEFAULT_CURRENCY) {
  const num = Number(amount) || 0;
  const meta =
    CURRENCIES.find((c) => c.key === currencySymbol) || CURRENCIES[0];
  return `${meta.key}${num.toLocaleString(meta.locale, {
    minimumFractionDigits: num % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function getStockStatus(stock, minStock = 5) {
  const qty = Number(stock) || 0;
  const threshold = Number(minStock) || 0;
  if (qty <= 0) return 'out';
  if (qty <= threshold) return 'low';
  return 'in';
}

export function getCategoryIcon(category, customCategories) {
  const list = Array.isArray(customCategories) && customCategories.length > 0
    ? customCategories
    : CATEGORIES;
  const target = String(category || '').toLowerCase();
  const found = list.find(
    (c) =>
      String(c.key || '').toLowerCase() === target ||
      String(c.label || '').toLowerCase() === target
  );
  return found ? found.icon : 'cube-outline';
}

export function getColorTempMeta(colorTemp) {
  if (!colorTemp) return null;
  const normalized = String(colorTemp).trim().toUpperCase();
  return (
    COLOR_TEMPS.find((t) => t.key === normalized) || {
      key: normalized,
      label: normalized,
      tone: '',
      color: '#D4D4D8',
      glowColor: '#A1A1AA',
    }
  );
}

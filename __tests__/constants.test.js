import {
  CATEGORIES,
  DEFAULT_CURRENCY,
  DEFAULT_QUOTE_MARKUP,
  formatCurrency,
  getCategoryIcon,
  getColorTempMeta,
  getReorderProgress,
  getStockStatus,
  hexToRgba,
} from '../src/utils/constants';

describe('constants helpers', () => {
  test('defaults to INR and 70% quote markup', () => {
    expect(DEFAULT_CURRENCY).toBe('₹');
    expect(DEFAULT_QUOTE_MARKUP).toBe(70);
  });

  test('formatCurrency formats INR, USD, EUR and decimals accurately', () => {
    expect(formatCurrency(366050, '₹')).toBe('₹3,66,050');
    expect(formatCurrency(1250.5, '₹')).toBe('₹1,250.50');
    expect(formatCurrency(1250, '$')).toBe('$1,250');
    expect(formatCurrency(1250, '€')).toBe('€1,250');
    expect(formatCurrency(undefined, '₹')).toBe('₹0');
  });

  test('getStockStatus respects out, low, and in-stock boundaries', () => {
    expect(getStockStatus(0, 5)).toBe('out');
    expect(getStockStatus(-2, 5)).toBe('out');
    expect(getStockStatus(5, 5)).toBe('low');
    expect(getStockStatus(3, 6)).toBe('low');
    expect(getStockStatus(6, 5)).toBe('in');
  });

  test('getReorderProgress places minStock at 50% and clamps to [0, 100]', () => {
    expect(getReorderProgress(0, 10)).toEqual({ ratio: 0, percent: 0 });
    expect(getReorderProgress(10, 10)).toEqual({ ratio: 0.5, percent: 50 });
    expect(getReorderProgress(20, 10)).toEqual({ ratio: 1, percent: 100 });
    expect(getReorderProgress(99, 10)).toEqual({ ratio: 1, percent: 100 });
  });

  test('getCategoryIcon resolves defaults, custom categories, and fallback', () => {
    expect(getCategoryIcon('Bulb')).toBe('bulb-outline');
    expect(getCategoryIcon('Unknown')).toBe('cube-outline');
    const custom = [...CATEGORIES, { key: 'Outdoor', label: 'Outdoor', icon: 'flame-outline' }];
    expect(getCategoryIcon('outdoor', custom)).toBe('flame-outline');
  });

  test('getColorTempMeta matches presets, handles custom Kelvin, and ignores empty', () => {
    expect(getColorTempMeta('')).toBeNull();
    expect(getColorTempMeta('2700k')).toMatchObject({
      key: '2700K',
      tone: 'Warm',
    });
    expect(getColorTempMeta('4500K')).toMatchObject({
      key: '4500K',
      label: '4500K',
      tone: '',
    });
  });

  test('hexToRgba converts 6-digit hex and falls back for invalid values', () => {
    expect(hexToRgba('#F59E0B', 0.5)).toBe('rgba(245, 158, 11, 0.5)');
    expect(hexToRgba('invalid', 0.3)).toBe('rgba(212, 212, 216, 0.3)');
  });
});

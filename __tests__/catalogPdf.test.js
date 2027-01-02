import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import {
  applyMarkupPercent,
  buildCatalogFileName,
  buildCatalogHtml,
  escapeHtml,
  exportCatalogPdf,
} from '../src/utils/catalogPdf';
import { DEFAULT_BUSINESS_PROFILE } from '../src/utils/constants';
import { MOCK_PRODUCTS } from './fixtures';

describe('catalogPdf generator', () => {
  test('escapeHtml sanitizes special HTML characters', () => {
    expect(escapeHtml('<script>"a" & \'b\'</script>')).toBe(
      '&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;'
    );
  });

  test('applyMarkupPercent clamps [0, 500] and rounds to 2 decimals', () => {
    expect(applyMarkupPercent(1000, 70)).toBe(1700);
    expect(applyMarkupPercent(199, 70)).toBe(338.3);
    expect(applyMarkupPercent(1000, -10)).toBe(1000);
    expect(applyMarkupPercent(1000, 999)).toBe(6000);
  });

  test('buildCatalogHtml renders LUMINA branding, marked-up prices, and zero internal leaks', () => {
    const sample = [MOCK_PRODUCTS[1], MOCK_PRODUCTS[5]]; // Chandelier (₹12,500), Fixture (₹6,200)
    const html = buildCatalogHtml({
      products: sample,
      currency: '₹',
      showPrices: true,
      markupPercent: 70,
      businessProfile: DEFAULT_BUSINESS_PROFILE,
      dateLabel: '27 Dec 2026',
    });

    // Business Profile
    expect(html).toContain('LUMINA The Designer Light Store');
    expect(html).toContain('+91 8317036078');
    expect(html).toContain('Ram Nagar Colony Lakhimpur Kheri');
    expect(html).toContain('27 Dec 2026');

    // Product details & +70% marked-up prices
    expect(html).toContain('Halo Linear LED Chandelier');
    expect(html).toContain('CHN-HL-3000');
    expect(html).toContain('₹21,250'); // 12500 * 1.7
    expect(html).toContain('₹10,540'); // 6200 * 1.7

    // Zero leakage of base prices, markup %, stock counts, or OOS tags
    expect(html).not.toContain('₹12,500');
    expect(html).not.toContain('₹6,200');
    expect(html).not.toMatch(/70%|markup|out of stock|in stock|minStock/i);
  });

  test('buildCatalogHtml omits prices cleanly when showPrices is false', () => {
    const html = buildCatalogHtml({
      products: [MOCK_PRODUCTS[1]],
      currency: '₹',
      showPrices: false,
      markupPercent: 70,
      businessProfile: {},
      dateLabel: '27 Dec 2026',
    });

    expect(html).not.toContain('<div class="price-row">');
    expect(html).not.toContain('₹21,250');
    expect(html).not.toContain('LUMINA The Designer Light Store');
    expect(html).toContain('Product Catalog');
    expect(html).toContain('Chandelier &middot; 1 Fixture');
  });

  test('buildCatalogHtml renders photo img tag when product has imageUrl', () => {
    const html = buildCatalogHtml({
      products: [{ ...MOCK_PRODUCTS[0], imageUrl: 'https://example.com/bulb.jpg' }],
      showPrices: true,
      markupPercent: 70,
      businessProfile: DEFAULT_BUSINESS_PROFILE,
    });
    expect(html).toContain('<img class="photo" src="https://example.com/bulb.jpg"');
  });

  test('buildCatalogFileName creates clean brand and category filenames', () => {
    expect(
      buildCatalogFileName({
        products: [MOCK_PRODUCTS[1]],
        businessProfile: DEFAULT_BUSINESS_PROFILE,
      })
    ).toBe('LUMINA-Chandelier-Catalog.pdf');
    expect(
      buildCatalogFileName({
        products: [MOCK_PRODUCTS[0], MOCK_PRODUCTS[1]],
        businessProfile: DEFAULT_BUSINESS_PROFILE,
      })
    ).toBe('LUMINA-Collection-Catalog.pdf');
  });

  test('exportCatalogPdf writes base64 PDF into scoped cache and shares it', async () => {
    const result = await exportCatalogPdf({
      products: [MOCK_PRODUCTS[0]],
      currency: '₹',
      showPrices: true,
      markupPercent: 70,
      businessProfile: DEFAULT_BUSINESS_PROFILE,
    });

    expect(Print.printToFileAsync).toHaveBeenCalledWith(
      expect.objectContaining({ base64: true })
    );
    expect(FileSystem.__mockCreate).toHaveBeenCalledWith({
      intermediates: true,
      overwrite: true,
    });
    expect(FileSystem.__mockWrite).toHaveBeenCalledWith(
      'JVBERi0xLjQKbW9jaw==',
      { encoding: 'base64' }
    );
    expect(Sharing.isAvailableAsync).toHaveBeenCalledTimes(1);
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      'file:///scoped-cache/LUMINA-Bulb-Catalog.pdf',
      expect.objectContaining({
        mimeType: 'application/pdf',
        dialogTitle: 'Share Catalog PDF',
      })
    );
    expect(result).toEqual({ uri: 'file:///scoped-cache/LUMINA-Bulb-Catalog.pdf' });
  });
});

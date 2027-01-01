import {
  buildSpecsSummary,
  calculateSaleTotals,
  formatInvoiceNumber,
  parseInvoiceSequence,
  round2,
} from '../src/utils/salesMath';

describe('salesMath helpers', () => {
  test('round2 avoids floating-point drift', () => {
    expect(round2(199 * 1.7)).toBe(338.3);
    expect(round2(10.005)).toBe(10.01);
  });

  test('formatInvoiceNumber and parseInvoiceSequence round-trip cleanly', () => {
    const dt = new Date('2026-12-29T10:00:00Z');
    const inv = formatInvoiceNumber(12, dt);
    expect(inv).toBe('LUM-2026-0012');
    expect(parseInvoiceSequence(inv, 2026)).toBe(12);
    expect(parseInvoiceSequence(inv, 2025)).toBe(0);
    expect(parseInvoiceSequence('BAD', 2026)).toBe(0);
  });

  test('buildSpecsSummary joins non-empty lighting specs', () => {
    expect(
      buildSpecsSummary({ wattage: '48W', colorTemp: '3000K', finish: 'Brushed Brass' })
    ).toBe('48W · 3000K · Brushed Brass');
    expect(
      buildSpecsSummary({ wattage: '120W', colorTemp: '', finish: 'Matte Black' })
    ).toBe('120W · Matte Black');
  });

  test('calculateSaleTotals computes flat discount, intra-state CGST/SGST, and profit excl. GST', () => {
    const res = calculateSaleTotals({
      items: [
        { productId: '1', qty: 2, costPrice: 1000, soldPrice: 1700 }, // 3400
        { productId: '2', qty: 1, costPrice: 500, soldPrice: 1000 }, // 1000
      ],
      discountType: 'flat',
      discountValue: 400,
      gstEnabled: true,
      gstRate: 18,
      isInterstate: false,
    });

    expect(res.subtotal).toBe(4400);
    expect(res.discountAmount).toBe(400);
    expect(res.taxableAmount).toBe(4000);
    expect(res.cgstAmount).toBe(360);
    expect(res.sgstAmount).toBe(360);
    expect(res.igstAmount).toBe(0);
    expect(res.grandTotal).toBe(4720);
    expect(res.totalCost).toBe(2500);
    // Profit excludes GST: 4000 - 2500 = 1500
    expect(res.profit).toBe(1500);
  });

  test('calculateSaleTotals computes percent discount and inter-state IGST', () => {
    const res = calculateSaleTotals({
      items: [{ productId: '1', qty: 1, costPrice: 1000, soldPrice: 2000 }],
      discountType: 'percent',
      discountValue: 10,
      gstEnabled: true,
      gstRate: 12,
      isInterstate: true,
    });

    expect(res.discountAmount).toBe(200);
    expect(res.taxableAmount).toBe(1800);
    expect(res.cgstAmount).toBe(0);
    expect(res.sgstAmount).toBe(0);
    expect(res.igstAmount).toBe(216);
    expect(res.grandTotal).toBe(2016);
    expect(res.profit).toBe(800);
  });

  test('calculateSaleTotals clamps oversized discount at subtotal', () => {
    const res = calculateSaleTotals({
      items: [{ productId: '1', qty: 1, costPrice: 500, soldPrice: 1000 }],
      discountType: 'flat',
      discountValue: 5000,
      gstEnabled: false,
    });
    expect(res.discountAmount).toBe(1000);
    expect(res.taxableAmount).toBe(0);
    expect(res.grandTotal).toBe(0);
    expect(res.profit).toBe(-500);
  });

  test('calculateSaleTotals back-calculates GST cleanly when gstInclusive is true', () => {
    const res = calculateSaleTotals({
      items: [{ productId: '1', qty: 1, costPrice: 800, soldPrice: 1400 }],
      gstEnabled: true,
      gstRate: 18,
      gstInclusive: true,
      isInterstate: false,
    });
    expect(res.grandTotal).toBe(1400);
    expect(res.taxableAmount).toBe(1186.44);
    expect(res.gstAmount).toBe(213.56);
    expect(res.cgstAmount).toBe(106.78);
    expect(res.sgstAmount).toBe(106.78);
    expect(res.profit).toBe(386.44); // 1186.44 - 800
  });

  test('calculateSaleTotals applies discount before back-calculating inclusive GST', () => {
    const res = calculateSaleTotals({
      items: [{ productId: '1', qty: 1, costPrice: 700, soldPrice: 1400 }],
      discountType: 'flat',
      discountValue: 220, // customer pays 1180 total
      gstEnabled: true,
      gstRate: 18,
      gstInclusive: true,
      isInterstate: true,
    });
    expect(res.grandTotal).toBe(1180);
    expect(res.taxableAmount).toBe(1000);
    expect(res.igstAmount).toBe(180);
    expect(res.profit).toBe(300);
  });
});

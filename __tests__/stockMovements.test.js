import {
  formatMonthLabel,
  getMovementMeta,
  matchesMovementFilter,
  matchesSaleQuery,
  shiftMonth,
  summarizeMovements,
} from '../src/utils/stockMovements';

describe('stockMovements helpers', () => {
  test('summarizes movements excluding opening balance', () => {
    const summary = summarizeMovements([
      { movementType: 'opening', delta: 10 },
      { movementType: 'manual_add', delta: 5 },
      { movementType: 'sale', delta: -3 },
      { movementType: 'void_restore', delta: 3 },
      { movementType: 'manual_remove', delta: -2 },
    ]);
    expect(summary).toEqual({ totalIn: 8, totalOut: 5, netChange: 3 });
  });

  test('resolves labels and tones cleanly including auto tone', () => {
    expect(getMovementMeta({ movementType: 'opening', delta: 5 }).title).toBe(
      'Opening balance'
    );
    expect(
      getMovementMeta({
        movementType: 'manual_add',
        delta: 4,
        reason: 'Restock',
      })
    ).toMatchObject({ title: 'Restock', resolvedTone: 'in' });
    expect(
      getMovementMeta({ movementType: 'quick_adjust', delta: -2 }).resolvedTone
    ).toBe('out');
    expect(
      getMovementMeta({ movementType: 'quick_adjust', delta: 2 }).resolvedTone
    ).toBe('in');
  });

  test('filters movements by all, in, out, and sales', () => {
    const sale = { movementType: 'sale', delta: -2 };
    const restore = { movementType: 'void_restore', delta: 2 };
    const add = { movementType: 'manual_add', delta: 5 };
    const rem = { movementType: 'manual_remove', delta: -1 };

    expect(matchesMovementFilter(sale, 'sales')).toBe(true);
    expect(matchesMovementFilter(restore, 'sales')).toBe(true);
    expect(matchesMovementFilter(add, 'sales')).toBe(false);
    expect(matchesMovementFilter(add, 'in')).toBe(true);
    expect(matchesMovementFilter(rem, 'out')).toBe(true);
    expect(matchesMovementFilter(sale, 'out')).toBe(true);
    expect(matchesMovementFilter(sale, 'all')).toBe(true);
  });

  test('matches sales across invoice, customer, phone, notes, and line item SKU', () => {
    const sampleSale = {
      invoiceNumber: 'LUM-2026-0042',
      customerName: 'Aarav Mehta',
      customerPhone: '+91 9876543210',
      customerGstin: '',
      note: 'Living room order',
      paymentMode: 'UPI',
      items: [{ productName: 'Halo Chandelier', sku: 'CHN-HL-3000' }],
    };

    expect(matchesSaleQuery(sampleSale, '')).toBe(true);
    expect(matchesSaleQuery(sampleSale, '0042')).toBe(true);
    expect(matchesSaleQuery(sampleSale, 'aarav')).toBe(true);
    expect(matchesSaleQuery(sampleSale, '987654')).toBe(true);
    expect(matchesSaleQuery(sampleSale, 'chn-hl')).toBe(true);
    expect(matchesSaleQuery(sampleSale, 'halo')).toBe(true);
    expect(matchesSaleQuery(sampleSale, 'living')).toBe(true);
    expect(matchesSaleQuery(sampleSale, 'missing-term')).toBe(false);
  });

  test('shifts and formats months reliably', () => {
    const jan = new Date(2026, 0, 15);
    const dec = shiftMonth(jan, -1);
    expect(dec.getFullYear()).toBe(2025);
    expect(dec.getMonth()).toBe(11);
    expect(formatMonthLabel(dec)).toMatch(/Dec.*2025/);
  });
});

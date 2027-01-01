import {
  fromDbCategory,
  fromDbProduct,
  fromDbPurchase,
  fromDbPurchaseItem,
  fromDbSale,
  fromDbSaleItem,
  fromDbSettings,
  fromDbStockBatch,
  fromDbStockMovement,
  toDbCategory,
  toDbProduct,
  toDbPurchase,
  toDbPurchaseItem,
  toDbSale,
  toDbSaleItem,
  toDbSettings,
  toDbStockBatch,
  toDbStockMovement,
} from '../src/utils/supabaseMappers';

describe('supabaseMappers', () => {
  test('maps products cleanly between snake_case DB rows and camelCase app objects', () => {
    const dbRow = {
      id: 'uuid-1',
      name: 'Halo Chandelier',
      sku: 'chn-hl-3000',
      category: 'Chandelier',
      wattage: '48W',
      color_temp: '3000K',
      finish: 'Brushed Brass',
      stock: 3,
      min_stock: 6,
      price: '12500.00',
      previous_price: '11000.00',
      image_url: 'https://cdn.example.com/halo.jpg',
    };

    const appObj = fromDbProduct(dbRow);
    expect(appObj).toMatchObject({
      id: 'uuid-1',
      name: 'Halo Chandelier',
      sku: 'CHN-HL-3000',
      colorTemp: '3000K',
      minStock: 6,
      price: 12500,
      previousPrice: 11000,
      imageUrl: 'https://cdn.example.com/halo.jpg',
    });

    const roundTrip = toDbProduct(appObj, 'user-123');
    expect(roundTrip).toEqual({
      user_id: 'user-123',
      name: 'Halo Chandelier',
      sku: 'CHN-HL-3000',
      category: 'Chandelier',
      wattage: '48W',
      color_temp: '3000K',
      finish: 'Brushed Brass',
      stock: 3,
      min_stock: 6,
      price: 12500,
      previous_price: 11000,
      image_url: 'https://cdn.example.com/halo.jpg',
    });
  });

  test('clamps negative numbers when serializing products', () => {
    const row = toDbProduct({
      name: ' Test ',
      sku: ' abc ',
      stock: -5,
      minStock: -2,
      price: -100,
    });
    expect(row.name).toBe('Test');
    expect(row.sku).toBe('ABC');
    expect(row.stock).toBe(0);
    expect(row.min_stock).toBe(0);
    expect(row.price).toBe(0);
  });

  test('maps categories cleanly', () => {
    expect(
      toDbCategory({ label: '  Track Lights  ', icon: 'flash-outline' }, 'u1')
    ).toEqual({
      user_id: 'u1',
      key: 'Track Lights',
      label: 'Track Lights',
      icon: 'flash-outline',
    });
    expect(
      fromDbCategory({ id: 'c1', key: 'Outdoor', label: 'Outdoor', icon: 'flame-outline' })
    ).toMatchObject({ id: 'c1', key: 'Outdoor', label: 'Outdoor', icon: 'flame-outline' });
  });

  test('maps settings while preserving intentionally blank branding fields and clamping ranges', () => {
    const settings = fromDbSettings({
      currency: '$',
      default_min_stock: 10,
      quote_markup: 85,
      business_name: '',
      business_phone: '+91 8317036078',
      business_address: '',
      theme_mode: 'light',
    });
    expect(settings).toEqual({
      currency: '$',
      defaultMinStock: 10,
      quoteMarkup: 85,
      businessProfile: {
        name: '',
        phone: '+91 8317036078',
        address: '',
        gstin: '',
      },
      themeMode: 'light',
    });

    const patch = toDbSettings(
      {
        quoteMarkup: 999,
        defaultMinStock: -4,
        businessProfile: { name: 'LUMINA', gstin: '09abcde1234f1z5' },
      },
      'u1'
    );
    expect(patch).toEqual({
      user_id: 'u1',
      quote_markup: 500,
      default_min_stock: 0,
      business_name: 'LUMINA',
      business_gstin: '09ABCDE1234F1Z5',
    });
  });

  test('maps stock movements cleanly between snake_case DB rows and app objects', () => {
    const dbRow = {
      id: 'm1',
      product_id: 'p1',
      movement_type: 'sale',
      delta: -2,
      prev_stock: 5,
      next_stock: 3,
      reason: 'Sale LUM-2026-0001',
      note: 'Walk-in Customer',
      sale_id: 's1',
      reference_label: 'LUM-2026-0001',
      created_at: '2026-12-29T10:00:00.000Z',
    };
    const appObj = fromDbStockMovement(dbRow);
    expect(appObj).toEqual({
      id: 'm1',
      productId: 'p1',
      movementType: 'sale',
      delta: -2,
      prevStock: 5,
      nextStock: 3,
      reason: 'Sale LUM-2026-0001',
      note: 'Walk-in Customer',
      saleId: 's1',
      purchaseId: null,
      referenceLabel: 'LUM-2026-0001',
      createdAt: '2026-12-29T10:00:00.000Z',
    });

    expect(toDbStockMovement(appObj, 'u1')).toEqual({
      user_id: 'u1',
      product_id: 'p1',
      movement_type: 'sale',
      delta: -2,
      prev_stock: 5,
      next_stock: 3,
      reason: 'Sale LUM-2026-0001',
      note: 'Walk-in Customer',
      sale_id: 's1',
      purchase_id: null,
      reference_label: 'LUM-2026-0001',
      created_at: '2026-12-29T10:00:00.000Z',
    });
  });

  test('maps purchases and purchase items cleanly', () => {
    const pRow = {
      id: 'pur-1',
      purchase_number: 'PUR-2027-0001',
      supplier_bill_number: 'INV-42',
      purchased_at: '2027-01-01T10:00:00.000Z',
      supplier_name: 'Lumen Depot',
      supplier_phone: '+91 9999999999',
      supplier_gstin: '09aabcu9603r1zm',
      note: 'Batch 1',
      payment_mode: 'Bank',
      payment_status: 'Paid',
      subtotal: '2000.00',
      discount_type: 'flat',
      discount_value: 0,
      discount_amount: 0,
      taxable_amount: '2000.00',
      gst_enabled: true,
      gst_rate: 18,
      gst_inclusive: true,
      is_interstate: false,
      cgst_amount: '180.00',
      sgst_amount: '180.00',
      igst_amount: 0,
      grand_total: '2360.00',
      status: 'completed',
      voided_at: null,
    };
    const pur = fromDbPurchase(pRow, []);
    expect(pur.purchaseNumber).toBe('PUR-2027-0001');
    expect(pur.gstInclusive).toBe(true);
    const dbPur = toDbPurchase(pur, 'u1');
    expect(dbPur.supplier_gstin).toBe('09AABCU9603R1ZM');
    expect(dbPur.gst_inclusive).toBe(true);

    const item = fromDbPurchaseItem({
      id: 'pi-1',
      purchase_id: 'pur-1',
      product_id: 'p1',
      product_name: 'Halo',
      sku: 'chn-hl',
      category: 'Chandelier',
      qty: 2,
      unit_cost: '1000.00',
      prev_product_price: '900.00',
      price_updated: true,
      line_total: '2000.00',
    });
    expect(item).toMatchObject({
      sku: 'CHN-HL',
      unitCost: 1000,
      prevProductPrice: 900,
      priceUpdated: true,
    });
    expect(toDbPurchaseItem(item, 'pur-1', 'u1').prev_product_price).toBe(900);
  });

  test('maps stock batches and sale item batch_allocations cleanly', () => {
    const bRow = {
      id: 'b-1',
      product_id: 'p1',
      purchase_id: 'pur-1',
      unit_cost: '100.50',
      initial_qty: 10,
      remaining_qty: 6,
      source: 'purchase',
      received_at: '2027-01-01T10:00:00.000Z',
      created_at: '2027-01-01T10:00:00.000Z',
    };
    const batch = fromDbStockBatch(bRow);
    expect(batch).toMatchObject({
      id: 'b-1',
      unitCost: 100.5,
      initialQty: 10,
      remainingQty: 6,
      source: 'purchase',
    });
    expect(toDbStockBatch(batch, 'u1')).toMatchObject({
      user_id: 'u1',
      product_id: 'p1',
      purchase_id: 'pur-1',
      unit_cost: 100.5,
      remaining_qty: 6,
    });

    const saleItem = fromDbSaleItem({
      id: 'si-1',
      sale_id: 's1',
      product_id: 'p1',
      product_name: 'Halo',
      qty: 2,
      deducted_qty: 2,
      cost_price: 100,
      sold_price: 170,
      line_total: 340,
      batch_allocations: [{ batchId: 'b-1', qty: 2, unitCost: 100 }],
    });
    expect(saleItem.batchAllocations).toEqual([
      { batchId: 'b-1', qty: 2, unitCost: 100 },
    ]);
    expect(toDbSaleItem(saleItem, 's1', 'u1').batch_allocations).toEqual([
      { batchId: 'b-1', qty: 2, unitCost: 100 },
    ]);
  });

  test('round-trips gst_inclusive on sales mappers', () => {
    const sale = fromDbSale({
      id: 's-inc',
      invoice_number: 'LUM-2027-0009',
      gst_enabled: true,
      gst_rate: 18,
      gst_inclusive: true,
      grand_total: 1400,
    });
    expect(sale.gstInclusive).toBe(true);
    expect(toDbSale(sale, 'u1').gst_inclusive).toBe(true);
  });
});

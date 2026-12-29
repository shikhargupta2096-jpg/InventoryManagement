import {
  fromDbCategory,
  fromDbProduct,
  fromDbSettings,
  fromDbStockMovement,
  toDbCategory,
  toDbProduct,
  toDbSettings,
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
      reference_label: 'LUM-2026-0001',
      created_at: '2026-12-29T10:00:00.000Z',
    });
  });
});

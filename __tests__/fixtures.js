export const MOCK_PRODUCTS = [
  {
    id: 'mock-1',
    name: 'Vintage Edison Bulb ST64',
    sku: 'BLB-ED-2700',
    category: 'Bulb',
    wattage: '6W',
    colorTemp: '2700K',
    finish: 'Clear Glass',
    stock: 148,
    minStock: 25,
    price: 250,
    updatedAt: '2026-12-20T10:15:00Z',
  },
  {
    id: 'mock-2',
    name: 'Halo Linear LED Chandelier',
    sku: 'CHN-HL-3000',
    category: 'Chandelier',
    wattage: '48W',
    colorTemp: '3000K',
    finish: 'Brushed Brass',
    stock: 3,
    minStock: 6,
    price: 12500,
    updatedAt: '2026-12-21T14:30:00Z',
  },
  {
    id: 'mock-3',
    name: 'Architectural Wall Sconce',
    sku: 'SCN-AR-4000',
    category: 'Wall Sconce',
    wattage: '12W',
    colorTemp: '4000K',
    finish: 'Matte Black',
    stock: 42,
    minStock: 12,
    price: 2800,
    updatedAt: '2026-12-22T09:00:00Z',
  },
  {
    id: 'mock-4',
    name: 'Recessed Trimless Downlight',
    sku: 'FIX-RD-4000',
    category: 'Fixture',
    wattage: '15W',
    colorTemp: '4000K',
    finish: 'White',
    stock: 0,
    minStock: 20,
    price: 850,
    updatedAt: '2026-12-23T16:45:00Z',
  },
  {
    id: 'mock-5',
    name: 'COB Flexible LED Strip (5m)',
    sku: 'STR-COB-3000',
    category: 'LED Strip',
    wattage: '50W',
    colorTemp: '3000K',
    finish: 'White',
    stock: 8,
    minStock: 10,
    price: 1450,
    updatedAt: '2026-12-24T11:20:00Z',
  },
  {
    id: 'mock-6',
    name: 'Nordic Opal Pendant Fixture',
    sku: 'FIX-NP-2700',
    category: 'Fixture',
    wattage: '18W',
    colorTemp: '2700K',
    finish: 'Antique Gold',
    stock: 19,
    minStock: 8,
    price: 6200,
    updatedAt: '2026-12-24T15:10:00Z',
  },
  {
    id: 'mock-7',
    name: 'Smart Dimmer Driver 120W',
    sku: 'ACC-DM-120',
    category: 'Accessory',
    wattage: '120W',
    colorTemp: '',
    finish: 'Matte Black',
    stock: 0,
    minStock: 10,
    price: 1800,
    updatedAt: '2026-12-25T08:00:00Z',
  },
  {
    id: 'mock-8',
    name: 'Daylight Track Spot Head',
    sku: 'FIX-TS-5000',
    category: 'Fixture',
    wattage: '20W',
    colorTemp: '5000K',
    finish: 'Chrome',
    stock: 27,
    minStock: 10,
    price: 1650,
    updatedAt: '2026-12-25T09:30:00Z',
  },
];

export function buildOpeningBatches(list) {
  const now = new Date().toISOString();
  return (list || [])
    .filter((p) => (Number(p.stock) || 0) > 0)
    .map((p) => {
      const qty = Math.max(1, Math.round(Number(p.stock) || 0));
      return {
        id: `opening-batch-${p.id}`,
        productId: p.id,
        purchaseId: null,
        unitCost: Math.max(0, Number(p.price) || 0),
        initialQty: qty,
        remainingQty: qty,
        source: 'opening',
        receivedAt: now,
        createdAt: now,
      };
    });
}

export function buildOpeningMovements(list) {
  const now = new Date().toISOString();
  return (list || []).map((p) => {
    const qty = Math.max(0, Math.round(Number(p.stock) || 0));
    return {
      id: `opening-${p.id}`,
      productId: p.id,
      movementType: 'opening',
      delta: qty,
      prevStock: 0,
      nextStock: qty,
      reason: 'Opening balance',
      note: 'Starting stock before history tracking',
      saleId: null,
      referenceLabel: '',
      createdAt: now,
    };
  });
}

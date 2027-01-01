import {
  computeProductStockValue,
  consumeFifoBatches,
  groupActiveBatchesByPrice,
  sortBatchesFifo,
} from '../src/utils/stockBatches';

describe('stockBatches FIFO helpers', () => {
  const sampleBatches = [
    {
      id: 'b2',
      productId: 'p1',
      unitCost: 150,
      initialQty: 10,
      remainingQty: 10,
      receivedAt: '2027-01-05T10:00:00.000Z',
      createdAt: '2027-01-05T10:00:00.000Z',
    },
    {
      id: 'b1',
      productId: 'p1',
      unitCost: 100,
      initialQty: 10,
      remainingQty: 10,
      receivedAt: '2027-01-01T10:00:00.000Z',
      createdAt: '2027-01-01T10:00:00.000Z',
    },
  ];

  test('sorts oldest batch first (FIFO)', () => {
    expect(sortBatchesFifo(sampleBatches).map((b) => b.id)).toEqual([
      'b1',
      'b2',
    ]);
  });

  test('computes exact multi-tier stock value and groups active tiers cleanly', () => {
    const product = { id: 'p1', stock: 20, price: 150 };
    expect(computeProductStockValue(product, sampleBatches)).toBe(2500);
    expect(
      groupActiveBatchesByPrice([
        ...sampleBatches,
        {
          id: 'b3',
          productId: 'p1',
          unitCost: 100,
          initialQty: 5,
          remainingQty: 5,
          receivedAt: '2027-01-06T10:00:00.000Z',
        },
        {
          id: 'b-empty',
          productId: 'p1',
          unitCost: 80,
          initialQty: 3,
          remainingQty: 0,
          receivedAt: '2026-12-20T10:00:00.000Z',
        },
      ])
    ).toEqual([
      { unitCost: 100, qty: 15, totalValue: 1500 },
      { unitCost: 150, qty: 10, totalValue: 1500 },
    ]);
  });

  test('consumes oldest batch first and splits cost accurately across tiers', () => {
    const res = consumeFifoBatches(sampleBatches, 12);
    expect(res.totalDeducted).toBe(12);
    expect(res.totalCost).toBe(1300); // 10*100 + 2*150
    expect(res.avgUnitCost).toBe(108.33);
    expect(res.allocations).toEqual([
      { batchId: 'b1', qty: 10, unitCost: 100 },
      { batchId: 'b2', qty: 2, unitCost: 150 },
    ]);
    expect(res.updates).toEqual([
      { id: 'b1', remainingQty: 0 },
      { id: 'b2', remainingQty: 8 },
    ]);
  });

  test('handles partial backorder deduction beyond available batches', () => {
    const res = consumeFifoBatches(sampleBatches, 25);
    expect(res.totalDeducted).toBe(20);
    expect(res.totalCost).toBe(2500);
  });

  test('falls back to stock * price when no active batches exist', () => {
    expect(computeProductStockValue({ stock: 4, price: 250 }, [])).toBe(1000);
  });
});

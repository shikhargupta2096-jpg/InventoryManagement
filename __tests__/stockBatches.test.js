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

  test('returns 0 when product stock is 0 even if stale batches exist', () => {
    expect(
      computeProductStockValue(
        { id: 'p1', stock: 0, price: 550 },
        [
          {
            id: 'b-stale',
            productId: 'p1',
            unitCost: 550,
            initialQty: 550,
            remainingQty: 550,
            receivedAt: '2027-01-02T07:38:07.107Z',
          },
        ]
      )
    ).toBe(0);
  });

  test('caps batch value at actual product.stock when batches have drifted high', () => {
    // Reproduces SKU 6263-1: initial typo batch 550 @ ₹550 + manual_add 1 @ ₹550,
    // while actual on-hand stock is 5 units -> must value at 5 × ₹550 = ₹2,750 (not ₹3,03,050)
    expect(
      computeProductStockValue(
        { id: '6263-1', stock: 5, price: 550 },
        [
          {
            id: 'b-typo',
            productId: '6263-1',
            unitCost: 550,
            initialQty: 550,
            remainingQty: 550,
            receivedAt: '2027-01-02T07:38:07.107Z',
          },
          {
            id: 'b-add',
            productId: '6263-1',
            unitCost: 550,
            initialQty: 1,
            remainingQty: 1,
            receivedAt: '2027-01-02T07:40:20.831Z',
          },
        ]
      )
    ).toBe(2750);
  });

  test('values uncovered units at product.price when stock exceeds active batches', () => {
    expect(
      computeProductStockValue(
        { id: 'p1', stock: 12, price: 200 },
        [
          {
            id: 'b1',
            productId: 'p1',
            unitCost: 150,
            initialQty: 10,
            remainingQty: 10,
            receivedAt: '2027-01-01T10:00:00.000Z',
          },
        ]
      )
    ).toBe(1900); // 10×150 + 2×200
  });
});

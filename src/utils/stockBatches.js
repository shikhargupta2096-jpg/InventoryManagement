import { round2 } from './salesMath';

export function sortBatchesFifo(batches = []) {
  return [...batches].sort((a, b) => {
    const tA = new Date(a?.receivedAt || a?.createdAt || 0).getTime() || 0;
    const tB = new Date(b?.receivedAt || b?.createdAt || 0).getTime() || 0;
    if (tA !== tB) return tA - tB;
    const cA = new Date(a?.createdAt || 0).getTime() || 0;
    const cB = new Date(b?.createdAt || 0).getTime() || 0;
    if (cA !== cB) return cA - cB;
    return String(a?.id || '').localeCompare(String(b?.id || ''));
  });
}

/**
 * Consumes up to `qtyToConsume` units from active batches in FIFO order (oldest first).
 * Returns exact allocations, total deducted qty, total FIFO cost, blended avg unit cost,
 * and patch list for updating remainingQty on affected batches.
 */
export function consumeFifoBatches(batches = [], qtyToConsume = 0) {
  const target = Math.max(0, Math.round(Number(qtyToConsume) || 0));
  if (target === 0) {
    return {
      allocations: [],
      totalDeducted: 0,
      totalCost: 0,
      avgUnitCost: 0,
      updates: [],
    };
  }

  const ordered = sortBatchesFifo(
    batches.filter((b) => (Number(b?.remainingQty) || 0) > 0)
  );

  let remainingToTake = target;
  let totalDeducted = 0;
  let totalCost = 0;
  const allocations = [];
  const updates = [];

  for (const batch of ordered) {
    if (remainingToTake <= 0) break;
    const avail = Math.max(0, Math.round(Number(batch.remainingQty) || 0));
    if (avail <= 0) continue;

    const take = Math.min(avail, remainingToTake);
    const unitCost = Math.max(0, round2(batch.unitCost));
    const nextRemaining = avail - take;

    allocations.push({
      batchId: batch.id,
      qty: take,
      unitCost,
    });
    updates.push({
      id: batch.id,
      remainingQty: nextRemaining,
    });

    totalDeducted += take;
    totalCost = round2(totalCost + take * unitCost);
    remainingToTake -= take;
  }

  const avgUnitCost =
    totalDeducted > 0 ? round2(totalCost / totalDeducted) : 0;

  return {
    allocations,
    totalDeducted,
    totalCost,
    avgUnitCost,
    updates,
  };
}

/**
 * Groups active batches (remainingQty > 0) by rounded unitCost in FIFO appearance order.
 */
export function groupActiveBatchesByPrice(batches = []) {
  const ordered = sortBatchesFifo(
    batches.filter((b) => (Number(b?.remainingQty) || 0) > 0)
  );

  const map = new Map();
  for (const b of ordered) {
    const unitCost = Math.max(0, round2(b.unitCost));
    const qty = Math.max(0, Math.round(Number(b.remainingQty) || 0));
    if (qty <= 0) continue;

    if (!map.has(unitCost)) {
      map.set(unitCost, {
        unitCost,
        qty: 0,
        totalValue: 0,
      });
    }
    const entry = map.get(unitCost);
    entry.qty += qty;
    entry.totalValue = round2(entry.qty * unitCost);
  }

  return [...map.values()];
}

/**
 * Computes exact remaining stock value from active FIFO batches when present.
 * Caps counted batch units at `product.stock` so stale/drifted batches can never
 * inflate inventory value above actual on-hand stock, and returns 0 when stock is 0.
 * Falls back to stock * product.price if no active batches are loaded yet.
 */
export function computeProductStockValue(product, batches = []) {
  const hasExplicitStock =
    product !== null &&
    product !== undefined &&
    product.stock !== undefined &&
    product.stock !== null;
  const stock = hasExplicitStock ? Math.max(0, Number(product.stock) || 0) : 0;
  const price = Math.max(0, Number(product?.price) || 0);

  if (hasExplicitStock && stock === 0) {
    return 0;
  }

  const active = sortBatchesFifo(
    (batches || []).filter((b) => (Number(b?.remainingQty) || 0) > 0)
  );
  if (active.length > 0) {
    if (!hasExplicitStock) {
      return active.reduce(
        (sum, b) =>
          round2(
            sum +
              Math.max(0, Math.round(Number(b.remainingQty) || 0)) *
                Math.max(0, round2(b.unitCost))
          ),
        0
      );
    }

    let remaining = stock;
    let total = 0;
    for (const b of active) {
      if (remaining <= 0) break;
      const qty = Math.max(0, Math.round(Number(b.remainingQty) || 0));
      const take = Math.min(qty, remaining);
      total = round2(total + take * Math.max(0, round2(b.unitCost)));
      remaining -= take;
    }
    if (remaining > 0) {
      total = round2(total + remaining * price);
    }
    return total;
  }

  return round2(stock * price);
}

export const QUICK_ADJUST_WINDOW_MS = 15000;

export const MOVEMENT_REASONS = [
  'Restock',
  'Return',
  'Damage',
  'Display',
  'Count Fix',
];

export const MOVEMENT_META = {
  opening: {
    label: 'Opening balance',
    icon: 'flag-outline',
    tone: 'neutral',
  },
  initial: {
    label: 'Initial stock',
    icon: 'add-circle-outline',
    tone: 'in',
  },
  quick_adjust: {
    label: 'Quick adjust',
    icon: 'swap-vertical-outline',
    tone: 'auto',
  },
  manual_add: {
    label: 'Stock added',
    icon: 'arrow-down-circle-outline',
    tone: 'in',
  },
  manual_remove: {
    label: 'Stock removed',
    icon: 'arrow-up-circle-outline',
    tone: 'out',
  },
  manual_set: {
    label: 'Stock set',
    icon: 'options-outline',
    tone: 'auto',
  },
  edit_adjust: {
    label: 'Edited stock',
    icon: 'create-outline',
    tone: 'auto',
  },
  sale: {
    label: 'Sale',
    icon: 'receipt-outline',
    tone: 'sale',
  },
  void_restore: {
    label: 'Voided sale',
    icon: 'refresh-circle-outline',
    tone: 'in',
  },
  purchase: {
    label: 'Purchase',
    icon: 'bag-add-outline',
    tone: 'in',
  },
  purchase_void: {
    label: 'Voided purchase',
    icon: 'bag-remove-outline',
    tone: 'out',
  },
};

export function getMovementMeta(movement) {
  const base = MOVEMENT_META[movement?.movementType] || {
    label: 'Stock update',
    icon: 'cube-outline',
    tone: 'auto',
  };
  const delta = Number(movement?.delta) || 0;
  const resolvedTone =
    base.tone === 'auto'
      ? delta > 0
        ? 'in'
        : delta < 0
        ? 'out'
        : 'neutral'
      : base.tone;

  return {
    ...base,
    resolvedTone,
    title: String(movement?.reason || '').trim() || base.label,
  };
}

export function summarizeMovements(movements = []) {
  let totalIn = 0;
  let totalOut = 0;

  for (const m of movements) {
    if (m?.movementType === 'opening') continue;
    const delta = Number(m?.delta) || 0;
    if (delta > 0) totalIn += delta;
    else if (delta < 0) totalOut += Math.abs(delta);
  }

  return {
    totalIn,
    totalOut,
    netChange: totalIn - totalOut,
  };
}

export function matchesMovementFilter(movement, filter) {
  if (!movement || filter === 'all') return true;
  if (filter === 'sales') {
    return (
      movement.movementType === 'sale' ||
      movement.movementType === 'void_restore'
    );
  }
  const delta = Number(movement.delta) || 0;
  if (filter === 'in') return delta > 0;
  if (filter === 'out') return delta < 0;
  return true;
}

export function formatMonthLabel(date) {
  const dt = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(dt.getTime())) return '';
  try {
    return dt.toLocaleDateString('en-IN', {
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
  }
}

export function shiftMonth(date, delta) {
  const base = date instanceof Date ? date : new Date(date);
  return new Date(base.getFullYear(), base.getMonth() + delta, 1);
}

export function matchesSaleQuery(sale, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  if (!sale) return false;

  if (String(sale.invoiceNumber || '').toLowerCase().includes(q)) return true;
  if (String(sale.customerName || '').toLowerCase().includes(q)) return true;
  if (String(sale.customerPhone || '').toLowerCase().includes(q)) return true;
  if (String(sale.customerGstin || '').toLowerCase().includes(q)) return true;
  if (String(sale.note || '').toLowerCase().includes(q)) return true;
  if (String(sale.paymentMode || '').toLowerCase().includes(q)) return true;

  if (Array.isArray(sale.items)) {
    return sale.items.some(
      (it) =>
        String(it?.productName || '').toLowerCase().includes(q) ||
        String(it?.sku || '').toLowerCase().includes(q)
    );
  }

  return false;
}

export function matchesPurchaseQuery(purchase, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  if (!purchase) return false;

  if (String(purchase.purchaseNumber || '').toLowerCase().includes(q)) return true;
  if (String(purchase.supplierBillNumber || '').toLowerCase().includes(q)) return true;
  if (String(purchase.supplierName || '').toLowerCase().includes(q)) return true;
  if (String(purchase.supplierPhone || '').toLowerCase().includes(q)) return true;
  if (String(purchase.supplierGstin || '').toLowerCase().includes(q)) return true;
  if (String(purchase.note || '').toLowerCase().includes(q)) return true;
  if (String(purchase.paymentMode || '').toLowerCase().includes(q)) return true;

  if (Array.isArray(purchase.items)) {
    return purchase.items.some(
      (it) =>
        String(it?.productName || '').toLowerCase().includes(q) ||
        String(it?.sku || '').toLowerCase().includes(q)
    );
  }

  return false;
}

export function formatMovementTime(iso) {
  const dt = iso ? new Date(iso) : null;
  if (!dt || Number.isNaN(dt.getTime())) return '';
  try {
    return dt.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dt.toISOString().slice(0, 16).replace('T', ' ');
  }
}

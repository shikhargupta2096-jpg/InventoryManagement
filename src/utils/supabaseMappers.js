import {
  CURRENCIES,
  DEFAULT_BUSINESS_PROFILE,
  DEFAULT_CURRENCY,
  DEFAULT_QUOTE_MARKUP,
} from './constants';

export function fromDbCategory(row) {
  if (!row) return null;
  const label = row.label || row.key || 'Unnamed';
  return {
    id: row.id,
    key: row.key || label,
    label,
    icon: row.icon || 'cube-outline',
    createdAt: row.created_at || undefined,
    updatedAt: row.updated_at || undefined,
  };
}

export function toDbCategory(data, userId) {
  const cleanLabel = String(data?.label || data?.key || '').trim();
  const row = {
    key: cleanLabel,
    label: cleanLabel,
    icon: data?.icon || 'cube-outline',
  };
  if (userId) row.user_id = userId;
  return row;
}

export function fromDbProduct(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name || '',
    sku: String(row.sku || '').toUpperCase(),
    category: row.category || 'Fixture',
    wattage: row.wattage || '',
    colorTemp: row.color_temp || '',
    finish: row.finish || '',
    stock: Math.max(0, Number(row.stock) || 0),
    minStock: Math.max(0, Number(row.min_stock) || 0),
    price: Math.max(0, Number(row.price) || 0),
    previousPrice:
      row.previous_price !== null && row.previous_price !== undefined
        ? Math.max(0, Number(row.previous_price) || 0)
        : null,
    imageUrl: row.image_url || undefined,
    createdAt: row.created_at || undefined,
    updatedAt: row.updated_at || undefined,
  };
}

export function toDbProduct(data, userId) {
  const row = {
    name: String(data?.name || '').trim(),
    sku: String(data?.sku || '').trim().toUpperCase(),
    category: data?.category || 'Fixture',
    wattage: String(data?.wattage || '').trim(),
    color_temp: String(data?.colorTemp || '').trim(),
    finish: String(data?.finish || '').trim(),
    stock: Math.max(0, Math.round(Number(data?.stock) || 0)),
    min_stock: Math.max(0, Math.round(Number(data?.minStock) || 0)),
    price: Math.max(0, Number(data?.price) || 0),
    image_url: data?.imageUrl || null,
  };
  if (data && Object.prototype.hasOwnProperty.call(data, 'previousPrice')) {
    row.previous_price =
      data.previousPrice === null || data.previousPrice === undefined
        ? null
        : Math.max(0, Number(data.previousPrice) || 0);
  }
  if (userId) row.user_id = userId;
  return row;
}

export function fromDbSettings(row) {
  if (!row) return null;
  const currency = CURRENCIES.some((c) => c.key === row.currency)
    ? row.currency
    : DEFAULT_CURRENCY;
  const minStock = Number(row.default_min_stock);
  const markup = Number(row.quote_markup);
  const themeMode = ['dark', 'light', 'system'].includes(row.theme_mode)
    ? row.theme_mode
    : 'light';

  return {
    currency,
    defaultMinStock:
      !Number.isNaN(minStock) && minStock >= 0 ? Math.min(999, Math.round(minStock)) : 5,
    quoteMarkup:
      !Number.isNaN(markup) && markup >= 0
        ? Math.min(500, Math.round(markup))
        : DEFAULT_QUOTE_MARKUP,
    businessProfile: {
      name:
        typeof row.business_name === 'string'
          ? row.business_name
          : DEFAULT_BUSINESS_PROFILE.name,
      phone:
        typeof row.business_phone === 'string'
          ? row.business_phone
          : DEFAULT_BUSINESS_PROFILE.phone,
      address:
        typeof row.business_address === 'string'
          ? row.business_address
          : DEFAULT_BUSINESS_PROFILE.address,
      gstin:
        typeof row.business_gstin === 'string'
          ? row.business_gstin
          : DEFAULT_BUSINESS_PROFILE.gstin,
    },
    themeMode,
  };
}

export function toDbSettings(patch, userId) {
  const row = {};
  if (userId) row.user_id = userId;
  if (typeof patch?.currency === 'string') {
    row.currency = patch.currency;
  }
  if (patch?.defaultMinStock !== undefined) {
    row.default_min_stock = Math.max(
      0,
      Math.min(999, Math.round(Number(patch.defaultMinStock) || 0))
    );
  }
  if (patch?.quoteMarkup !== undefined) {
    row.quote_markup = Math.max(
      0,
      Math.min(500, Math.round(Number(patch.quoteMarkup) || 0))
    );
  }
  if (patch?.businessProfile && typeof patch.businessProfile === 'object') {
    if (typeof patch.businessProfile.name === 'string') {
      row.business_name = patch.businessProfile.name;
    }
    if (typeof patch.businessProfile.phone === 'string') {
      row.business_phone = patch.businessProfile.phone;
    }
    if (typeof patch.businessProfile.address === 'string') {
      row.business_address = patch.businessProfile.address;
    }
    if (typeof patch.businessProfile.gstin === 'string') {
      row.business_gstin = patch.businessProfile.gstin.trim().toUpperCase();
    }
  }
  if (
    typeof patch?.themeMode === 'string' &&
    ['dark', 'light', 'system'].includes(patch.themeMode)
  ) {
    row.theme_mode = patch.themeMode;
  }
  return row;
}

export function fromDbSaleItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    saleId: row.sale_id,
    productId: row.product_id || null,
    productName: row.product_name || '',
    sku: String(row.sku || '').toUpperCase(),
    category: row.category || '',
    specs: row.specs || '',
    qty: Math.max(1, Math.round(Number(row.qty) || 1)),
    deductedQty: Math.max(0, Math.round(Number(row.deducted_qty) || 0)),
    costPrice: Math.max(0, Number(row.cost_price) || 0),
    soldPrice: Math.max(0, Number(row.sold_price) || 0),
    lineTotal: Math.max(0, Number(row.line_total) || 0),
    batchAllocations: Array.isArray(row.batch_allocations)
      ? row.batch_allocations
      : [],
  };
}

export function toDbSaleItem(item, saleId, userId) {
  const row = {
    sale_id: saleId,
    product_id: item.productId || null,
    product_name: String(item.productName || '').trim(),
    sku: String(item.sku || '').trim().toUpperCase(),
    category: String(item.category || '').trim(),
    specs: String(item.specs || '').trim(),
    qty: Math.max(1, Math.round(Number(item.qty) || 1)),
    deducted_qty: Math.max(0, Math.round(Number(item.deductedQty) || 0)),
    cost_price: Math.max(0, Number(item.costPrice) || 0),
    sold_price: Math.max(0, Number(item.soldPrice) || 0),
    line_total: Math.max(0, Number(item.lineTotal) || 0),
    batch_allocations: Array.isArray(item.batchAllocations)
      ? item.batchAllocations
      : [],
  };
  if (userId) row.user_id = userId;
  return row;
}

export function fromDbSale(row, items = []) {
  if (!row) return null;
  return {
    id: row.id,
    invoiceNumber: row.invoice_number || '',
    soldAt: row.sold_at || row.created_at || new Date().toISOString(),
    customerName: row.customer_name || '',
    customerPhone: row.customer_phone || '',
    customerAddress: row.customer_address || '',
    customerGstin: row.customer_gstin || '',
    note: row.note || '',
    paymentMode: row.payment_mode || 'UPI',
    paymentStatus: row.payment_status || 'Paid',
    subtotal: Math.max(0, Number(row.subtotal) || 0),
    discountType: row.discount_type === 'percent' ? 'percent' : 'flat',
    discountValue: Math.max(0, Number(row.discount_value) || 0),
    discountAmount: Math.max(0, Number(row.discount_amount) || 0),
    taxableAmount: Math.max(0, Number(row.taxable_amount) || 0),
    gstEnabled: Boolean(row.gst_enabled),
    gstRate: Math.max(0, Number(row.gst_rate) || 0),
    gstInclusive: Boolean(row.gst_inclusive),
    isInterstate: Boolean(row.is_interstate),
    cgstAmount: Math.max(0, Number(row.cgst_amount) || 0),
    sgstAmount: Math.max(0, Number(row.sgst_amount) || 0),
    igstAmount: Math.max(0, Number(row.igst_amount) || 0),
    grandTotal: Math.max(0, Number(row.grand_total) || 0),
    totalCost: Math.max(0, Number(row.total_cost) || 0),
    profit: Number(row.profit) || 0,
    status: row.status === 'voided' ? 'voided' : 'completed',
    voidedAt: row.voided_at || null,
    items,
  };
}

export function toDbSale(sale, userId) {
  const row = {
    invoice_number: String(sale.invoiceNumber || '').trim(),
    sold_at: sale.soldAt || new Date().toISOString(),
    customer_name: String(sale.customerName || '').trim(),
    customer_phone: String(sale.customerPhone || '').trim(),
    customer_address: String(sale.customerAddress || '').trim(),
    customer_gstin: String(sale.customerGstin || '').trim().toUpperCase(),
    note: String(sale.note || '').trim(),
    payment_mode: sale.paymentMode || 'UPI',
    payment_status: sale.paymentStatus || 'Paid',
    subtotal: Math.max(0, Number(sale.subtotal) || 0),
    discount_type: sale.discountType === 'percent' ? 'percent' : 'flat',
    discount_value: Math.max(0, Number(sale.discountValue) || 0),
    discount_amount: Math.max(0, Number(sale.discountAmount) || 0),
    taxable_amount: Math.max(0, Number(sale.taxableAmount) || 0),
    gst_enabled: Boolean(sale.gstEnabled),
    gst_rate: Math.max(0, Number(sale.gstRate) || 0),
    gst_inclusive: Boolean(sale.gstInclusive),
    is_interstate: Boolean(sale.isInterstate),
    cgst_amount: Math.max(0, Number(sale.cgstAmount) || 0),
    sgst_amount: Math.max(0, Number(sale.sgstAmount) || 0),
    igst_amount: Math.max(0, Number(sale.igstAmount) || 0),
    grand_total: Math.max(0, Number(sale.grandTotal) || 0),
    total_cost: Math.max(0, Number(sale.totalCost) || 0),
    profit: Number(sale.profit) || 0,
    status: sale.status === 'voided' ? 'voided' : 'completed',
    voided_at: sale.voidedAt || null,
  };
  if (userId) row.user_id = userId;
  return row;
}

export function fromDbStockMovement(row) {
  if (!row) return null;
  return {
    id: row.id,
    productId: row.product_id,
    movementType: row.movement_type || 'edit_adjust',
    delta: Math.round(Number(row.delta) || 0),
    prevStock: Math.max(0, Math.round(Number(row.prev_stock) || 0)),
    nextStock: Math.max(0, Math.round(Number(row.next_stock) || 0)),
    reason: row.reason || '',
    note: row.note || '',
    saleId: row.sale_id || null,
    purchaseId: row.purchase_id || null,
    referenceLabel: row.reference_label || '',
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export function toDbStockMovement(movement, userId) {
  const row = {
    product_id: movement.productId,
    movement_type: movement.movementType || 'edit_adjust',
    delta: Math.round(Number(movement.delta) || 0),
    prev_stock: Math.max(0, Math.round(Number(movement.prevStock) || 0)),
    next_stock: Math.max(0, Math.round(Number(movement.nextStock) || 0)),
    reason: String(movement.reason || '').trim(),
    note: String(movement.note || '').trim(),
    sale_id: movement.saleId || null,
    purchase_id: movement.purchaseId || null,
    reference_label: String(movement.referenceLabel || '').trim(),
  };
  if (movement.createdAt) row.created_at = movement.createdAt;
  if (userId) row.user_id = userId;
  return row;
}

export function fromDbPurchaseItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    purchaseId: row.purchase_id,
    productId: row.product_id || null,
    productName: row.product_name || '',
    sku: String(row.sku || '').toUpperCase(),
    category: row.category || '',
    qty: Math.max(1, Math.round(Number(row.qty) || 1)),
    unitCost: Math.max(0, Number(row.unit_cost) || 0),
    prevProductPrice:
      row.prev_product_price !== null && row.prev_product_price !== undefined
        ? Math.max(0, Number(row.prev_product_price) || 0)
        : null,
    priceUpdated: Boolean(row.price_updated),
    lineTotal: Math.max(0, Number(row.line_total) || 0),
  };
}

export function toDbPurchaseItem(item, purchaseId, userId) {
  const row = {
    purchase_id: purchaseId,
    product_id: item.productId || null,
    product_name: String(item.productName || '').trim(),
    sku: String(item.sku || '').trim().toUpperCase(),
    category: String(item.category || '').trim(),
    qty: Math.max(1, Math.round(Number(item.qty) || 1)),
    unit_cost: Math.max(0, Number(item.unitCost) || 0),
    prev_product_price:
      item.prevProductPrice === null || item.prevProductPrice === undefined
        ? null
        : Math.max(0, Number(item.prevProductPrice) || 0),
    price_updated: Boolean(item.priceUpdated),
    line_total: Math.max(0, Number(item.lineTotal) || 0),
  };
  if (userId) row.user_id = userId;
  return row;
}

export function fromDbPurchase(row, items = []) {
  if (!row) return null;
  return {
    id: row.id,
    purchaseNumber: row.purchase_number || '',
    supplierBillNumber: row.supplier_bill_number || '',
    purchasedAt: row.purchased_at || row.created_at || new Date().toISOString(),
    supplierName: row.supplier_name || '',
    supplierPhone: row.supplier_phone || '',
    supplierGstin: row.supplier_gstin || '',
    note: row.note || '',
    paymentMode: row.payment_mode || 'Bank',
    paymentStatus: row.payment_status || 'Paid',
    subtotal: Math.max(0, Number(row.subtotal) || 0),
    discountType: row.discount_type === 'percent' ? 'percent' : 'flat',
    discountValue: Math.max(0, Number(row.discount_value) || 0),
    discountAmount: Math.max(0, Number(row.discount_amount) || 0),
    taxableAmount: Math.max(0, Number(row.taxable_amount) || 0),
    gstEnabled: Boolean(row.gst_enabled),
    gstRate: Math.max(0, Number(row.gst_rate) || 0),
    gstInclusive: Boolean(row.gst_inclusive),
    isInterstate: Boolean(row.is_interstate),
    cgstAmount: Math.max(0, Number(row.cgst_amount) || 0),
    sgstAmount: Math.max(0, Number(row.sgst_amount) || 0),
    igstAmount: Math.max(0, Number(row.igst_amount) || 0),
    grandTotal: Math.max(0, Number(row.grand_total) || 0),
    status: row.status === 'voided' ? 'voided' : 'completed',
    voidedAt: row.voided_at || null,
    items,
  };
}

export function toDbPurchase(purchase, userId) {
  const row = {
    purchase_number: String(purchase.purchaseNumber || '').trim(),
    supplier_bill_number: String(purchase.supplierBillNumber || '').trim(),
    purchased_at: purchase.purchasedAt || new Date().toISOString(),
    supplier_name: String(purchase.supplierName || '').trim(),
    supplier_phone: String(purchase.supplierPhone || '').trim(),
    supplier_gstin: String(purchase.supplierGstin || '').trim().toUpperCase(),
    note: String(purchase.note || '').trim(),
    payment_mode: purchase.paymentMode || 'Bank',
    payment_status: purchase.paymentStatus || 'Paid',
    subtotal: Math.max(0, Number(purchase.subtotal) || 0),
    discount_type: purchase.discountType === 'percent' ? 'percent' : 'flat',
    discount_value: Math.max(0, Number(purchase.discountValue) || 0),
    discount_amount: Math.max(0, Number(purchase.discountAmount) || 0),
    taxable_amount: Math.max(0, Number(purchase.taxableAmount) || 0),
    gst_enabled: Boolean(purchase.gstEnabled),
    gst_rate: Math.max(0, Number(purchase.gstRate) || 0),
    gst_inclusive: Boolean(purchase.gstInclusive),
    is_interstate: Boolean(purchase.isInterstate),
    cgst_amount: Math.max(0, Number(purchase.cgstAmount) || 0),
    sgst_amount: Math.max(0, Number(purchase.sgstAmount) || 0),
    igst_amount: Math.max(0, Number(purchase.igstAmount) || 0),
    grand_total: Math.max(0, Number(purchase.grandTotal) || 0),
    status: purchase.status === 'voided' ? 'voided' : 'completed',
    voided_at: purchase.voidedAt || null,
  };
  if (userId) row.user_id = userId;
  return row;
}

export function fromDbStockBatch(row) {
  if (!row) return null;
  const initialQty = Math.max(1, Math.round(Number(row.initial_qty) || 1));
  const remainingQty = Math.max(
    0,
    Math.min(initialQty, Math.round(Number(row.remaining_qty) || 0))
  );
  return {
    id: row.id,
    productId: row.product_id,
    purchaseId: row.purchase_id || null,
    unitCost: Math.max(0, Number(row.unit_cost) || 0),
    initialQty,
    remainingQty,
    source: row.source || 'opening',
    receivedAt: row.received_at || row.created_at || new Date().toISOString(),
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export function toDbStockBatch(batch, userId) {
  const initialQty = Math.max(1, Math.round(Number(batch.initialQty) || 1));
  const remainingQty = Math.max(
    0,
    Math.min(initialQty, Math.round(Number(batch.remainingQty) || 0))
  );
  const row = {
    product_id: batch.productId,
    purchase_id: batch.purchaseId || null,
    unit_cost: Math.max(0, Number(batch.unitCost) || 0),
    initial_qty: initialQty,
    remaining_qty: remainingQty,
    source: batch.source || 'opening',
    received_at: batch.receivedAt || new Date().toISOString(),
  };
  if (userId) row.user_id = userId;
  return row;
}

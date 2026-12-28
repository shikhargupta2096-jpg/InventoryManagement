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
    : 'dark';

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
  }
  if (
    typeof patch?.themeMode === 'string' &&
    ['dark', 'light', 'system'].includes(patch.themeMode)
  ) {
    row.theme_mode = patch.themeMode;
  }
  return row;
}

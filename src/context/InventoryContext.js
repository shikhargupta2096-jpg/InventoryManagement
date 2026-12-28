import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from 'react';
import { isSupabaseConfigured, supabase } from '../config/supabase';
import { useAuth } from './AuthContext';
import {
  CATEGORIES as DEFAULT_CATEGORIES,
  MOCK_PRODUCTS,
  getStockStatus,
} from '../utils/constants';
import {
  fromDbCategory,
  fromDbProduct,
  toDbCategory,
  toDbProduct,
} from '../utils/supabaseMappers';

const InventoryContext = createContext(null);

export function InventoryProvider({ children }) {
  const { user, demoMode } = useAuth();
  const useCloud = isSupabaseConfigured && Boolean(supabase) && Boolean(user) && !demoMode;

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const activeCloudUserRef = useRef(null);

  const fetchCloudData = useCallback(
    async (activeUserId) => {
      const [prodRes, catRes] = await Promise.all([
        supabase
          .from('products')
          .select('*')
          .eq('user_id', activeUserId)
          .order('name', { ascending: true }),
        supabase
          .from('categories')
          .select('*')
          .eq('user_id', activeUserId)
          .order('label', { ascending: true }),
      ]);

      if (prodRes.error) throw prodRes.error;
      if (catRes.error) throw catRes.error;

      const mappedProducts = (prodRes.data || [])
        .map(fromDbProduct)
        .filter(Boolean);
      const mappedCategories = (catRes.data || [])
        .map(fromDbCategory)
        .filter(Boolean);

      return {
        mappedProducts,
        mappedCategories:
          mappedCategories.length > 0 ? mappedCategories : DEFAULT_CATEGORIES,
      };
    },
    []
  );

  useEffect(() => {
    if (!useCloud || !user?.id) {
      activeCloudUserRef.current = null;
      // Instant demo mode without waiting on backend configuration
      const timer = setTimeout(() => {
        setProducts((prev) => (prev.length > 0 ? prev : MOCK_PRODUCTS));
        setCategories((prev) => (prev.length > 0 ? prev : DEFAULT_CATEGORIES));
        setIsLive(false);
        setSyncError(null);
        setLoading(false);
      }, 280);
      return () => clearTimeout(timer);
    }

    let mounted = true;
    let retryTimer = null;
    const activeUserId = user.id;
    const switchedUser = activeCloudUserRef.current !== activeUserId;
    activeCloudUserRef.current = activeUserId;

    // Never leave demo mock rows mixed with a real signed-in account
    if (switchedUser) {
      setProducts([]);
      setCategories(DEFAULT_CATEGORIES);
    }
    setLoading(true);
    setSyncError(null);

    const runFetch = (attempt = 0) => {
      fetchCloudData(activeUserId)
        .then(({ mappedProducts, mappedCategories }) => {
          if (!mounted) return;
          setProducts(mappedProducts);
          setCategories(mappedCategories);
          setIsLive(true);
          setSyncError(null);
          setLoading(false);
        })
        .catch((err) => {
          if (!mounted) return;
          const message = err?.message || 'Could not reach Supabase.';
          console.warn(`Supabase fetch error (attempt ${attempt + 1}):`, message);
          if (attempt < 1) {
            // Retry once automatically to survive post-OAuth resume/network handoff
            retryTimer = setTimeout(() => runFetch(attempt + 1), 1500);
            return;
          }
          setIsLive(false);
          setSyncError(message);
          setLoading(false);
        });
    };

    runFetch(0);

    // Realtime sync across multiple phones signed into the same Google account
    let channel = null;
    try {
      channel = supabase
        .channel(`lumina-inventory-${activeUserId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'products',
            filter: `user_id=eq.${activeUserId}`,
          },
          () => {
            fetchCloudData(activeUserId)
              .then(({ mappedProducts }) => {
                if (mounted) {
                  setProducts(mappedProducts);
                  setIsLive(true);
                  setSyncError(null);
                }
              })
              .catch(() => {});
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'categories',
            filter: `user_id=eq.${activeUserId}`,
          },
          () => {
            fetchCloudData(activeUserId)
              .then(({ mappedCategories }) => {
                if (mounted) {
                  setCategories(mappedCategories);
                  setIsLive(true);
                  setSyncError(null);
                }
              })
              .catch(() => {});
          }
        )
        .subscribe();
    } catch (err) {
      console.warn('Supabase realtime setup skipped:', err?.message);
    }

    return () => {
      mounted = false;
      if (retryTimer) clearTimeout(retryTimer);
      if (channel) {
        try {
          supabase.removeChannel?.(channel);
        } catch {}
      }
    };
  }, [useCloud, user?.id, reloadKey, fetchCloudData]);

  const refresh = useCallback(() => {
    if (useCloud) {
      setReloadKey((k) => k + 1);
    } else {
      setLoading(true);
      setTimeout(() => setLoading(false), 260);
    }
  }, [useCloud]);

  const addProduct = useCallback(
    async (data) => {
      const now = new Date().toISOString();
      const payload = {
        name: data.name.trim(),
        sku: data.sku.trim().toUpperCase(),
        category: data.category || 'Fixture',
        wattage: (data.wattage || '').trim(),
        colorTemp: (data.colorTemp || '').trim(),
        finish: (data.finish || '').trim(),
        stock: Math.max(0, Number(data.stock) || 0),
        minStock: Math.max(0, Number(data.minStock) || 0),
        price: Math.max(0, Number(data.price) || 0),
        imageUrl: data.imageUrl || undefined,
        createdAt: now,
        updatedAt: now,
      };

      if (useCloud && isLive && user?.id) {
        const { data: inserted, error } = await supabase
          .from('products')
          .insert(toDbProduct(payload, user.id))
          .select('*')
          .single();
        if (error) throw error;
        const mapped = fromDbProduct(inserted);
        if (mapped) {
          setProducts((prev) => [mapped, ...prev]);
        }
      } else {
        setProducts((prev) => [
          { id: `local-${Date.now()}`, ...payload },
          ...prev,
        ]);
      }
    },
    [useCloud, isLive, user?.id]
  );

  const updateProduct = useCallback(
    async (id, data) => {
      const payload = {
        name: data.name.trim(),
        sku: data.sku.trim().toUpperCase(),
        category: data.category || 'Fixture',
        wattage: (data.wattage || '').trim(),
        colorTemp: (data.colorTemp || '').trim(),
        finish: (data.finish || '').trim(),
        stock: Math.max(0, Number(data.stock) || 0),
        minStock: Math.max(0, Number(data.minStock) || 0),
        price: Math.max(0, Number(data.price) || 0),
        imageUrl: data.imageUrl || undefined,
        updatedAt: new Date().toISOString(),
      };

      if (useCloud && isLive && user?.id) {
        const { data: updated, error } = await supabase
          .from('products')
          .update(toDbProduct(payload))
          .eq('id', id)
          .eq('user_id', user.id)
          .select('*')
          .single();
        if (error) throw error;
        const mapped = fromDbProduct(updated);
        if (mapped) {
          setProducts((prev) =>
            prev.map((item) => (item.id === id ? mapped : item))
          );
        }
      } else {
        setProducts((prev) =>
          prev.map((item) => (item.id === id ? { ...item, ...payload } : item))
        );
      }
    },
    [useCloud, isLive, user?.id]
  );

  const adjustStock = useCallback(
    async (id, delta) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const nextStock = Math.max(0, (Number(target.stock) || 0) + delta);
      if (nextStock === target.stock) return;

      const updatedAt = new Date().toISOString();
      setProducts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, stock: nextStock, updatedAt } : item
        )
      );

      if (useCloud && isLive && user?.id) {
        const { error } = await supabase
          .from('products')
          .update({ stock: nextStock })
          .eq('id', id)
          .eq('user_id', user.id);
        if (error) {
          console.warn('Could not sync stock adjustment:', error.message);
          setProducts((prev) =>
            prev.map((item) => (item.id === id ? target : item))
          );
        }
      }
    },
    [products, useCloud, isLive, user?.id]
  );

  const setStock = useCallback(
    async (id, nextValue) => {
      const safeStock = Math.max(0, Math.round(Number(nextValue) || 0));
      const previous = products.find((p) => p.id === id);
      const updatedAt = new Date().toISOString();

      setProducts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, stock: safeStock, updatedAt } : item
        )
      );

      if (useCloud && isLive && user?.id) {
        const { error } = await supabase
          .from('products')
          .update({ stock: safeStock })
          .eq('id', id)
          .eq('user_id', user.id);
        if (error) {
          console.warn('Could not sync bulk stock update:', error.message);
          if (previous) {
            setProducts((prev) =>
              prev.map((item) => (item.id === id ? previous : item))
            );
          }
          throw error;
        }
      }
    },
    [products, useCloud, isLive, user?.id]
  );

  const deleteProduct = useCallback(
    async (id) => {
      const target = products.find((item) => item.id === id) || null;
      if (useCloud && isLive && user?.id) {
        const { error } = await supabase
          .from('products')
          .delete()
          .eq('id', id)
          .eq('user_id', user.id);
        if (error) throw error;
      }
      setProducts((prev) => prev.filter((item) => item.id !== id));
      return target;
    },
    [useCloud, isLive, user?.id, products]
  );

  const restoreProduct = useCallback(
    async (product) => {
      if (!product) return;
      if (useCloud && isLive && user?.id) {
        const { data: inserted, error } = await supabase
          .from('products')
          .insert(toDbProduct(product, user.id))
          .select('*')
          .single();
        if (error) throw error;
        const mapped = fromDbProduct(inserted);
        if (mapped) {
          setProducts((prev) => [mapped, ...prev]);
        }
      } else {
        setProducts((prev) => {
          if (prev.some((p) => p.id === product.id)) return prev;
          return [product, ...prev];
        });
      }
    },
    [useCloud, isLive, user?.id]
  );

  const addCategory = useCallback(
    async ({ label, icon = 'cube-outline' }) => {
      const cleanLabel = String(label || '').trim();
      if (!cleanLabel) throw new Error('Category name is required.');

      const payload = {
        key: cleanLabel,
        label: cleanLabel,
        icon,
        createdAt: new Date().toISOString(),
      };

      if (useCloud && isLive && user?.id) {
        const { data: inserted, error } = await supabase
          .from('categories')
          .insert(toDbCategory(payload, user.id))
          .select('*')
          .single();
        if (error) throw error;
        const mapped = fromDbCategory(inserted);
        if (mapped) {
          setCategories((prev) => [...prev, mapped]);
        }
      } else {
        setCategories((prev) => [
          ...prev,
          { id: `cat-${Date.now()}`, ...payload },
        ]);
      }
    },
    [useCloud, isLive, user?.id]
  );

  const updateCategory = useCallback(
    async (target, { label, icon }) => {
      const cleanLabel = String(label || '').trim();
      if (!cleanLabel) throw new Error('Category name is required.');

      const oldKey = target.key || target.label;

      if (useCloud && isLive && user?.id && target.id) {
        const { error } = await supabase
          .from('categories')
          .update(toDbCategory({ label: cleanLabel, icon: icon || target.icon }))
          .eq('id', target.id)
          .eq('user_id', user.id);
        if (error) throw error;

        if (oldKey !== cleanLabel) {
          const { error: prodErr } = await supabase
            .from('products')
            .update({ category: cleanLabel })
            .eq('user_id', user.id)
            .eq('category', oldKey);
          if (prodErr) throw prodErr;
        }
      }

      setCategories((prev) =>
        prev.map((c) =>
          c.key === oldKey
            ? {
                ...c,
                key: cleanLabel,
                label: cleanLabel,
                icon: icon || c.icon || 'cube-outline',
              }
            : c
        )
      );

      if (oldKey !== cleanLabel) {
        setProducts((prev) =>
          prev.map((p) =>
            p.category === oldKey ? { ...p, category: cleanLabel } : p
          )
        );
      }
    },
    [useCloud, isLive, user?.id]
  );

  const deleteCategory = useCallback(
    async (target) => {
      const oldKey = target.key || target.label;
      if (useCloud && isLive && user?.id && target.id) {
        const { error } = await supabase
          .from('categories')
          .delete()
          .eq('id', target.id)
          .eq('user_id', user.id);
        if (error) throw error;
      }
      setCategories((prev) => prev.filter((c) => c.key !== oldKey));
      return target;
    },
    [useCloud, isLive, user?.id]
  );

  const restoreCategory = useCallback(
    async (category) => {
      if (!category) return;
      if (useCloud && isLive && user?.id) {
        const { data: inserted, error } = await supabase
          .from('categories')
          .insert(toDbCategory(category, user.id))
          .select('*')
          .single();
        if (error) throw error;
        const mapped = fromDbCategory(inserted);
        if (mapped) {
          setCategories((prev) => {
            if (prev.some((c) => c.key === mapped.key)) return prev;
            return [...prev, mapped];
          });
        }
      } else {
        setCategories((prev) => {
          if (prev.some((c) => c.key === category.key)) return prev;
          return [...prev, category];
        });
      }
    },
    [useCloud, isLive, user?.id]
  );

  const resetDemoData = useCallback(() => {
    setProducts(MOCK_PRODUCTS);
    setCategories(DEFAULT_CATEGORIES);
  }, []);

  const stats = useMemo(() => {
    let totalItems = 0;
    let totalValue = 0;
    const lowStockItems = [];
    const outOfStockItems = [];
    const categoryTotals = {};

    for (const item of products) {
      const qty = Number(item.stock) || 0;
      const price = Number(item.price) || 0;
      totalItems += qty;
      totalValue += qty * price;

      const status = getStockStatus(qty, item.minStock);
      if (status === 'out') {
        outOfStockItems.push(item);
      } else if (status === 'low') {
        lowStockItems.push(item);
      }

      const cat = item.category || 'Other';
      if (!categoryTotals[cat]) {
        categoryTotals[cat] = { category: cat, units: 0, skus: 0, value: 0 };
      }
      categoryTotals[cat].units += qty;
      categoryTotals[cat].skus += 1;
      categoryTotals[cat].value += qty * price;
    }

    const needsAttention = [...outOfStockItems, ...lowStockItems].sort(
      (a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0)
    );

    const categoryBreakdown = Object.values(categoryTotals).sort(
      (a, b) => b.value - a.value
    );

    return {
      totalItems,
      totalSkus: products.length,
      totalValue,
      lowStockItems,
      outOfStockItems,
      lowStockCount: lowStockItems.length,
      outOfStockCount: outOfStockItems.length,
      alertCount: lowStockItems.length + outOfStockItems.length,
      needsAttention,
      categoryBreakdown,
    };
  }, [products]);

  const value = useMemo(
    () => ({
      products,
      categories,
      loading,
      isLive,
      syncError,
      stats,
      refresh,
      addProduct,
      updateProduct,
      adjustStock,
      setStock,
      deleteProduct,
      restoreProduct,
      addCategory,
      updateCategory,
      deleteCategory,
      restoreCategory,
      resetDemoData,
    }),
    [
      products,
      categories,
      loading,
      isLive,
      syncError,
      stats,
      refresh,
      addProduct,
      updateProduct,
      adjustStock,
      setStock,
      deleteProduct,
      restoreProduct,
      addCategory,
      updateCategory,
      deleteCategory,
      restoreCategory,
      resetDemoData,
    ]
  );

  return (
    <InventoryContext.Provider value={value}>
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) {
    throw new Error('useInventory must be used within an InventoryProvider');
  }
  return ctx;
}

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  increment,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import {
  CATEGORIES as DEFAULT_CATEGORIES,
  MOCK_PRODUCTS,
  getStockStatus,
} from '../utils/constants';

const InventoryContext = createContext(null);

export function InventoryProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isFirebaseConfigured || !db) {
      // Instant demo mode without hanging on placeholder Firebase credentials
      const timer = setTimeout(() => {
        setProducts((prev) => (prev.length > 0 ? prev : MOCK_PRODUCTS));
        setCategories((prev) => (prev.length > 0 ? prev : DEFAULT_CATEGORIES));
        setIsLive(false);
        setSyncError(null);
        setLoading(false);
      }, 280);
      return () => clearTimeout(timer);
    }

    setLoading(true);
    const productsRef = collection(db, 'products');
    const unsubProducts = onSnapshot(
      productsRef,
      (snapshot) => {
        const list = snapshot.docs.map((snap) => ({
          id: snap.id,
          ...snap.data(),
        }));
        setProducts(list);
        setIsLive(true);
        setSyncError(null);
        setLoading(false);
      },
      (err) => {
        console.warn('Firestore listener error, falling back to demo data:', err?.message);
        setProducts((prev) => (prev.length > 0 ? prev : MOCK_PRODUCTS));
        setIsLive(false);
        setSyncError('Offline demo mode');
        setLoading(false);
      }
    );

    const categoriesRef = collection(db, 'categories');
    const unsubCategories = onSnapshot(
      categoriesRef,
      (snapshot) => {
        if (snapshot.empty) {
          setCategories(DEFAULT_CATEGORIES);
          return;
        }
        const list = snapshot.docs.map((snap) => {
          const data = snap.data();
          return {
            id: snap.id,
            key: data.key || data.label || snap.id,
            label: data.label || data.key || 'Unnamed',
            icon: data.icon || 'cube-outline',
          };
        });
        list.sort((a, b) => String(a.label).localeCompare(String(b.label)));
        setCategories(list);
      },
      (err) => {
        console.warn('Categories listener error, using defaults:', err?.message);
        setCategories((prev) => (prev.length > 0 ? prev : DEFAULT_CATEGORIES));
      }
    );

    return () => {
      unsubProducts();
      unsubCategories();
    };
  }, [reloadKey]);

  const refresh = useCallback(() => {
    if (isFirebaseConfigured && db) {
      setReloadKey((k) => k + 1);
    } else {
      setLoading(true);
      setTimeout(() => setLoading(false), 260);
    }
  }, []);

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
        createdAt: now,
        updatedAt: now,
      };

      if (isFirebaseConfigured && db && isLive) {
        await addDoc(collection(db, 'products'), payload);
      } else {
        setProducts((prev) => [
          { id: `local-${Date.now()}`, ...payload },
          ...prev,
        ]);
      }
    },
    [isLive]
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
        updatedAt: new Date().toISOString(),
      };

      if (isFirebaseConfigured && db && isLive) {
        await updateDoc(doc(db, 'products', id), payload);
      } else {
        setProducts((prev) =>
          prev.map((item) => (item.id === id ? { ...item, ...payload } : item))
        );
      }
    },
    [isLive]
  );

  const adjustStock = useCallback(
    async (id, delta) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const nextStock = Math.max(0, (Number(target.stock) || 0) + delta);
      if (nextStock === target.stock) return;

      const appliedDelta = nextStock - (Number(target.stock) || 0);

      if (isFirebaseConfigured && db && isLive) {
        // Optimistic update handled seamlessly by Firestore local cache/listener
        await updateDoc(doc(db, 'products', id), {
          stock: increment(appliedDelta),
          updatedAt: new Date().toISOString(),
        });
      } else {
        setProducts((prev) =>
          prev.map((item) =>
            item.id === id
              ? { ...item, stock: nextStock, updatedAt: new Date().toISOString() }
              : item
          )
        );
      }
    },
    [products, isLive]
  );

  const setStock = useCallback(
    async (id, nextValue) => {
      const safeStock = Math.max(0, Math.round(Number(nextValue) || 0));
      if (isFirebaseConfigured && db && isLive) {
        await updateDoc(doc(db, 'products', id), {
          stock: safeStock,
          updatedAt: new Date().toISOString(),
        });
      } else {
        setProducts((prev) =>
          prev.map((item) =>
            item.id === id
              ? { ...item, stock: safeStock, updatedAt: new Date().toISOString() }
              : item
          )
        );
      }
    },
    [isLive]
  );

  const deleteProduct = useCallback(
    async (id) => {
      const target = products.find((item) => item.id === id) || null;
      if (isFirebaseConfigured && db && isLive) {
        await deleteDoc(doc(db, 'products', id));
      } else {
        setProducts((prev) => prev.filter((item) => item.id !== id));
      }
      return target;
    },
    [isLive, products]
  );

  const restoreProduct = useCallback(
    async (product) => {
      if (!product) return;
      const { id, ...rest } = product;
      if (isFirebaseConfigured && db && isLive) {
        await addDoc(collection(db, 'products'), {
          ...rest,
          updatedAt: new Date().toISOString(),
        });
      } else {
        setProducts((prev) => {
          if (prev.some((p) => p.id === id)) return prev;
          return [product, ...prev];
        });
      }
    },
    [isLive]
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

      if (isFirebaseConfigured && db && isLive) {
        await addDoc(collection(db, 'categories'), payload);
      } else {
        setCategories((prev) => [
          ...prev,
          { id: `cat-${Date.now()}`, ...payload },
        ]);
      }
    },
    [isLive]
  );

  const updateCategory = useCallback(
    async (target, { label, icon }) => {
      const cleanLabel = String(label || '').trim();
      if (!cleanLabel) throw new Error('Category name is required.');

      const oldKey = target.key || target.label;

      if (isFirebaseConfigured && db && isLive && target.id) {
        await updateDoc(doc(db, 'categories', target.id), {
          key: cleanLabel,
          label: cleanLabel,
          icon: icon || target.icon || 'cube-outline',
          updatedAt: new Date().toISOString(),
        });
      } else {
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
      }

      // Keep existing products linked to the renamed category
      if (oldKey !== cleanLabel) {
        const affected = products.filter((p) => p.category === oldKey);
        if (isFirebaseConfigured && db && isLive) {
          await Promise.all(
            affected.map((p) =>
              updateDoc(doc(db, 'products', p.id), { category: cleanLabel })
            )
          );
        } else {
          setProducts((prev) =>
            prev.map((p) =>
              p.category === oldKey ? { ...p, category: cleanLabel } : p
            )
          );
        }
      }
    },
    [isLive, products]
  );

  const deleteCategory = useCallback(
    async (target) => {
      const oldKey = target.key || target.label;
      if (isFirebaseConfigured && db && isLive && target.id) {
        await deleteDoc(doc(db, 'categories', target.id));
      } else {
        setCategories((prev) => prev.filter((c) => c.key !== oldKey));
      }
      return target;
    },
    [isLive]
  );

  const restoreCategory = useCallback(
    async (category) => {
      if (!category) return;
      const { id, ...rest } = category;
      if (isFirebaseConfigured && db && isLive) {
        await addDoc(collection(db, 'categories'), rest);
      } else {
        setCategories((prev) => {
          if (prev.some((c) => c.key === category.key)) return prev;
          return [...prev, category];
        });
      }
    },
    [isLive]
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

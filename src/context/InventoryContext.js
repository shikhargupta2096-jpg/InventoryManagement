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
  getStockStatus,
} from '../utils/constants';
import {
  fromDbCategory,
  fromDbProduct,
  fromDbStockBatch,
  fromDbStockMovement,
  toDbCategory,
  toDbProduct,
  toDbStockBatch,
  toDbStockMovement,
} from '../utils/supabaseMappers';
import { QUICK_ADJUST_WINDOW_MS } from '../utils/stockMovements';
import {
  computeProductStockValue,
  consumeFifoBatches,
  sortBatchesFifo,
} from '../utils/stockBatches';

const InventoryContext = createContext(null);

export function InventoryProvider({ children, initialSeed = null }) {
  const { user } = useAuth();
  const useCloud = isSupabaseConfigured && Boolean(supabase) && Boolean(user);

  const [products, setProducts] = useState(() => initialSeed?.products || []);
  const [categories, setCategories] = useState(
    () => initialSeed?.categories || DEFAULT_CATEGORIES
  );
  const [movements, setMovements] = useState(() => initialSeed?.movements || []);
  const [batches, setBatches] = useState(() => initialSeed?.batches || []);
  const [loading, setLoading] = useState(() => (initialSeed ? false : true));
  const [isLive, setIsLive] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const activeCloudUserRef = useRef(null);
  const quickAdjustTrackRef = useRef(new Map());
  const movementSeqRef = useRef(0);
  const batchSeqRef = useRef(0);
  const pendingBatchInsertsRef = useRef(new Map());
  const batchUpdateChainsRef = useRef(new Map());

  const nextLocalMovementId = useCallback(() => {
    movementSeqRef.current += 1;
    return `local-mov-${Date.now()}-${movementSeqRef.current}`;
  }, []);

  const nextLocalBatchId = useCallback(() => {
    batchSeqRef.current += 1;
    return `local-batch-${Date.now()}-${batchSeqRef.current}`;
  }, []);

  const fetchCloudBatches = useCallback(async (activeUserId) => {
    const { data, error } = await supabase
      .from('stock_batches')
      .select('*')
      .eq('user_id', activeUserId)
      .order('received_at', { ascending: true });
    if (error) throw error;
    return (data || []).map(fromDbStockBatch).filter(Boolean);
  }, []);

  const fetchCloudMovements = useCallback(async (activeUserId) => {
    const { data, error } = await supabase
      .from('stock_movements')
      .select('*')
      .eq('user_id', activeUserId)
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) throw error;
    return (data || []).map(fromDbStockMovement).filter(Boolean);
  }, []);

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
      if (!initialSeed) {
        setProducts([]);
        setCategories(DEFAULT_CATEGORIES);
        setMovements([]);
        setBatches([]);
      }
      setIsLive(false);
      setSyncError(null);
      setLoading(false);
      return undefined;
    }

    let mounted = true;
    let retryTimer = null;
    const activeUserId = user.id;
    const switchedUser = activeCloudUserRef.current !== activeUserId;
    activeCloudUserRef.current = activeUserId;

    if (switchedUser) {
      setProducts([]);
      setCategories(DEFAULT_CATEGORIES);
      setMovements([]);
      setBatches([]);
      quickAdjustTrackRef.current.clear();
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
          // Fetch stock movements separately so a pending migration never blocks inventory
          fetchCloudMovements(activeUserId)
            .then((rows) => {
              if (mounted) setMovements(rows);
            })
            .catch((movErr) => {
              console.warn('Stock movements fetch skipped:', movErr?.message);
            });
          fetchCloudBatches(activeUserId)
            .then((rows) => {
              if (mounted) setBatches(rows);
            })
            .catch((batchErr) => {
              console.warn('Stock batches fetch skipped:', batchErr?.message);
            });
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
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'stock_movements',
            filter: `user_id=eq.${activeUserId}`,
          },
          () => {
            fetchCloudMovements(activeUserId)
              .then((rows) => {
                if (mounted) setMovements(rows);
              })
              .catch(() => {});
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'stock_batches',
            filter: `user_id=eq.${activeUserId}`,
          },
          () => {
            fetchCloudBatches(activeUserId)
              .then((rows) => {
                if (mounted) setBatches(rows);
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
  }, [
    useCloud,
    user?.id,
    reloadKey,
    fetchCloudData,
    fetchCloudMovements,
    fetchCloudBatches,
  ]);

  const addStockBatch = useCallback(
    ({
      productId,
      qty,
      unitCost,
      source = 'manual_add',
      purchaseId = null,
      receivedAt,
    }) => {
      const safeQty = Math.max(0, Math.round(Number(qty) || 0));
      if (!productId || safeQty <= 0) return Promise.resolve(null);
      const nowIso = receivedAt || new Date().toISOString();
      const tempId = nextLocalBatchId();
      const normalized = {
        id: tempId,
        productId,
        purchaseId: purchaseId || null,
        unitCost: Math.max(0, Number(unitCost) || 0),
        initialQty: safeQty,
        remainingQty: safeQty,
        source,
        receivedAt: nowIso,
        createdAt: new Date().toISOString(),
      };

      setBatches((prev) => [...prev, normalized]);

      if (!useCloud || !isLive || !user?.id) {
        return Promise.resolve(normalized);
      }

      const insertPromise = supabase
        .from('stock_batches')
        .insert(toDbStockBatch(normalized, user.id))
        .select('*')
        .single()
        .then(({ data, error }) => {
          if (error) {
            console.warn('Could not sync stock batch:', error.message);
            return normalized;
          }
          const mapped = fromDbStockBatch(data);
          if (mapped) {
            setBatches((prev) =>
              prev.map((b) => (b.id === tempId ? mapped : b))
            );
            return mapped;
          }
          return normalized;
        })
        .catch((err) => {
          console.warn('Could not sync stock batch:', err?.message);
          return normalized;
        })
        .finally(() => {
          pendingBatchInsertsRef.current.delete(tempId);
        });

      pendingBatchInsertsRef.current.set(tempId, insertPromise);
      return insertPromise;
    },
    [useCloud, isLive, user?.id, nextLocalBatchId]
  );

  const applyBatchUpdates = useCallback(
    (updates = []) => {
      if (!Array.isArray(updates) || updates.length === 0) return;
      const updateMap = new Map(updates.map((u) => [u.id, u.remainingQty]));
      setBatches((prev) =>
        prev.map((b) =>
          updateMap.has(b.id) ? { ...b, remainingQty: updateMap.get(b.id) } : b
        )
      );

      if (!useCloud || !isLive || !user?.id) return;

      updates.forEach(({ id, remainingQty }) => {
        if (!id || String(id).startsWith('opening-batch-')) {
          return;
        }
        const safeRemaining = Math.max(0, Math.round(Number(remainingQty) || 0));
        const isTemp = String(id).startsWith('local-batch-');
        const pendingInsert = isTemp
          ? pendingBatchInsertsRef.current.get(id)
          : null;

        if (isTemp && !pendingInsert) {
          return;
        }

        const prevChain = batchUpdateChainsRef.current.get(id) || Promise.resolve();
        const nextChain = prevChain
          .then(async () => {
            let remoteId = id;
            if (pendingInsert) {
              const resolved = await pendingInsert;
              remoteId = resolved?.id;
            }
            if (!remoteId || String(remoteId).startsWith('local-batch-')) {
              return;
            }
            const { error } = await supabase
              .from('stock_batches')
              .update({ remaining_qty: safeRemaining })
              .eq('id', remoteId)
              .eq('user_id', user.id);
            if (error) {
              console.warn('Could not update stock batch:', error.message);
            }
          })
          .catch(() => {})
          .finally(() => {
            if (batchUpdateChainsRef.current.get(id) === nextChain) {
              batchUpdateChainsRef.current.delete(id);
            }
          });
        batchUpdateChainsRef.current.set(id, nextChain);
      });
    },
    [useCloud, isLive, user?.id]
  );

  const consumeStockFifo = useCallback(
    (productId, qty, overrideBatches) => {
      const sourceBatches =
        overrideBatches || batches.filter((b) => b.productId === productId);
      const result = consumeFifoBatches(sourceBatches, qty);
      applyBatchUpdates(result.updates);
      return result;
    },
    [batches, applyBatchUpdates]
  );

  const restoreStockBatches = useCallback(
    (productId, allocations = []) => {
      if (!productId || !Array.isArray(allocations) || allocations.length === 0) {
        return;
      }
      const updates = [];
      const fallbackCreates = [];
      const byId = new Map(batches.map((b) => [b.id, b]));

      allocations.forEach((alloc) => {
        const qty = Math.max(0, Math.round(Number(alloc?.qty) || 0));
        if (qty <= 0) return;
        const unitCost = Math.max(0, Number(alloc?.unitCost) || 0);
        const existing = alloc?.batchId ? byId.get(alloc.batchId) : null;

        if (existing) {
          const room = Math.max(0, existing.initialQty - existing.remainingQty);
          const putBack = Math.min(room, qty);
          if (putBack > 0) {
            updates.push({
              id: existing.id,
              remainingQty: existing.remainingQty + putBack,
            });
          }
          const overflow = qty - putBack;
          if (overflow > 0) {
            fallbackCreates.push({ qty: overflow, unitCost });
          }
        } else {
          fallbackCreates.push({ qty, unitCost });
        }
      });

      if (updates.length > 0) {
        applyBatchUpdates(updates);
      }
      fallbackCreates.forEach(({ qty, unitCost }) => {
        addStockBatch({
          productId,
          qty,
          unitCost,
          source: 'void_restore',
        });
      });
    },
    [batches, applyBatchUpdates, addStockBatch]
  );

  const deductPurchaseBatch = useCallback(
    (productId, purchaseId, qty) => {
      const targetQty = Math.max(0, Math.round(Number(qty) || 0));
      if (!productId || targetQty <= 0) return;

      const productBatches = sortBatchesFifo(
        batches.filter(
          (b) => b.productId === productId && (Number(b.remainingQty) || 0) > 0
        )
      );
      const matchingPurchase = productBatches.filter(
        (b) => purchaseId && b.purchaseId === purchaseId
      );
      const otherBatches = productBatches.filter(
        (b) => !purchaseId || b.purchaseId !== purchaseId
      );

      let rem = targetQty;
      const updates = [];
      for (const b of [...matchingPurchase, ...otherBatches]) {
        if (rem <= 0) break;
        const take = Math.min(b.remainingQty, rem);
        updates.push({ id: b.id, remainingQty: b.remainingQty - take });
        rem -= take;
      }
      applyBatchUpdates(updates);
    },
    [batches, applyBatchUpdates]
  );

  const recordMovement = useCallback(
    (entry) => {
      const createdAt = entry.createdAt || new Date().toISOString();
      const tempId = entry.id || nextLocalMovementId();
      const normalized = {
        id: tempId,
        productId: entry.productId,
        movementType: entry.movementType || 'edit_adjust',
        delta: Math.round(Number(entry.delta) || 0),
        prevStock: Math.max(0, Math.round(Number(entry.prevStock) || 0)),
        nextStock: Math.max(0, Math.round(Number(entry.nextStock) || 0)),
        reason: String(entry.reason || '').trim(),
        note: String(entry.note || '').trim(),
        saleId: entry.saleId || null,
        purchaseId: entry.purchaseId || null,
        referenceLabel: String(entry.referenceLabel || '').trim(),
        createdAt,
      };

      setMovements((prev) => [normalized, ...prev]);

      if (!useCloud || !isLive || !user?.id) {
        return Promise.resolve(normalized);
      }

      return supabase
        .from('stock_movements')
        .insert(toDbStockMovement(normalized, user.id))
        .select('*')
        .single()
        .then(({ data, error }) => {
          if (error) {
            console.warn('Could not sync stock movement:', error.message);
            return normalized;
          }
          const mapped = fromDbStockMovement(data);
          if (mapped) {
            setMovements((prev) =>
              prev.map((m) => (m.id === tempId ? mapped : m))
            );
            return mapped;
          }
          return normalized;
        })
        .catch((err) => {
          console.warn('Could not sync stock movement:', err?.message);
          return normalized;
        });
    },
    [useCloud, isLive, user?.id, nextLocalMovementId]
  );

  const patchMovement = useCallback(
    (targetId, patch, syncPromise) => {
      setMovements((prev) =>
        prev.map((m) => (m.id === targetId ? { ...m, ...patch } : m))
      );

      if (!useCloud || !isLive || !user?.id) return;

      Promise.resolve(syncPromise)
        .then((resolved) => {
          const remoteId = resolved?.id || targetId;
          if (!remoteId || String(remoteId).startsWith('local-mov-')) return;
          return supabase
            .from('stock_movements')
            .update({
              delta: patch.delta,
              next_stock: patch.nextStock,
              created_at: patch.createdAt,
            })
            .eq('id', remoteId)
            .eq('user_id', user.id);
        })
        .catch((err) => {
          console.warn('Could not update stock movement:', err?.message);
        });
    },
    [useCloud, isLive, user?.id]
  );

  const removeMovement = useCallback(
    (targetId, syncPromise) => {
      setMovements((prev) => prev.filter((m) => m.id !== targetId));

      if (!useCloud || !isLive || !user?.id) return;

      Promise.resolve(syncPromise)
        .then((resolved) => {
          const remoteId = resolved?.id || targetId;
          if (!remoteId || String(remoteId).startsWith('local-mov-')) return;
          return supabase
            .from('stock_movements')
            .delete()
            .eq('id', remoteId)
            .eq('user_id', user.id);
        })
        .catch((err) => {
          console.warn('Could not remove stock movement:', err?.message);
        });
    },
    [useCloud, isLive, user?.id]
  );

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
          if (mapped.stock > 0) {
            recordMovement({
              productId: mapped.id,
              movementType: 'initial',
              delta: mapped.stock,
              prevStock: 0,
              nextStock: mapped.stock,
              reason: 'Initial stock',
            });
            addStockBatch({
              productId: mapped.id,
              qty: mapped.stock,
              unitCost: mapped.price,
              source: 'initial',
            });
          }
        }
      } else {
        const localId = `local-${Date.now()}`;
        setProducts((prev) => [{ id: localId, ...payload }, ...prev]);
        if (payload.stock > 0) {
          recordMovement({
            productId: localId,
            movementType: 'initial',
            delta: payload.stock,
            prevStock: 0,
            nextStock: payload.stock,
            reason: 'Initial stock',
          });
          addStockBatch({
            productId: localId,
            qty: payload.stock,
            unitCost: payload.price,
            source: 'initial',
          });
        }
      }
    },
    [useCloud, isLive, user?.id, recordMovement, addStockBatch]
  );

  const updateProduct = useCallback(
    async (id, data) => {
      const previous = products.find((item) => item.id === id);
      const prevStock = Math.max(0, Math.round(Number(previous?.stock) || 0));
      const prevPrice =
        previous !== undefined ? Math.max(0, Number(previous.price) || 0) : null;
      const nextPrice = Math.max(0, Number(data.price) || 0);
      const nextPreviousPrice =
        prevPrice !== null && nextPrice !== prevPrice
          ? prevPrice
          : previous?.previousPrice ?? null;
      const payload = {
        name: data.name.trim(),
        sku: data.sku.trim().toUpperCase(),
        category: data.category || 'Fixture',
        wattage: (data.wattage || '').trim(),
        colorTemp: (data.colorTemp || '').trim(),
        finish: (data.finish || '').trim(),
        stock: Math.max(0, Number(data.stock) || 0),
        minStock: Math.max(0, Number(data.minStock) || 0),
        price: nextPrice,
        previousPrice: nextPreviousPrice,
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

      const nextStock = Math.max(0, Math.round(Number(payload.stock) || 0));
      if (previous && nextStock !== prevStock) {
        quickAdjustTrackRef.current.delete(id);
        recordMovement({
          productId: id,
          movementType: 'edit_adjust',
          delta: nextStock - prevStock,
          prevStock,
          nextStock,
          reason: 'Edited stock',
        });

        // Keep FIFO stock_batches reconciled when Edit Product changes stock
        const activeBatchQty = batches
          .filter(
            (b) => b.productId === id && (Number(b.remainingQty) || 0) > 0
          )
          .reduce(
            (sum, b) => sum + Math.max(0, Math.round(Number(b.remainingQty) || 0)),
            0
          );

        if (nextStock < activeBatchQty) {
          consumeStockFifo(id, activeBatchQty - nextStock);
        } else if (nextStock > activeBatchQty) {
          addStockBatch({
            productId: id,
            qty: nextStock - activeBatchQty,
            unitCost: nextPrice,
            source: 'manual_add',
            receivedAt: payload.updatedAt,
          });
        }
      }
    },
    [
      products,
      batches,
      useCloud,
      isLive,
      user?.id,
      recordMovement,
      consumeStockFifo,
      addStockBatch,
    ]
  );

  const adjustStock = useCallback(
    async (id, delta) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const prevStock = Math.max(0, Math.round(Number(target.stock) || 0));
      const nextStock = Math.max(0, prevStock + delta);
      if (nextStock === prevStock) return;

      const updatedAt = new Date().toISOString();
      const appliedDelta = nextStock - prevStock;
      setProducts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, stock: nextStock, updatedAt } : item
        )
      );

      if (appliedDelta > 0) {
        addStockBatch({
          productId: id,
          qty: appliedDelta,
          unitCost: Number(target.price) || 0,
          source: 'manual_add',
          receivedAt: updatedAt,
        });
      } else if (appliedDelta < 0) {
        consumeStockFifo(id, Math.abs(appliedDelta));
      }

      // Coalesce consecutive ±1 taps on the same product within 15 seconds
      const nowMs = Date.now();
      const tracked = quickAdjustTrackRef.current.get(id);
      const canMerge =
        tracked && nowMs - tracked.lastTs <= QUICK_ADJUST_WINDOW_MS;

      if (canMerge) {
        const netDelta = nextStock - tracked.startStock;
        if (netDelta === 0) {
          quickAdjustTrackRef.current.delete(id);
          removeMovement(tracked.movementId, tracked.syncPromise);
        } else {
          tracked.lastTs = nowMs;
          tracked.lastStock = nextStock;
          patchMovement(
            tracked.movementId,
            { delta: netDelta, nextStock, createdAt: updatedAt },
            tracked.syncPromise
          );
        }
      } else {
        const tempId = nextLocalMovementId();
        const tracker = {
          movementId: tempId,
          startStock: prevStock,
          lastStock: nextStock,
          lastTs: nowMs,
          syncPromise: null,
        };
        quickAdjustTrackRef.current.set(id, tracker);
        const created = recordMovement({
          id: tempId,
          productId: id,
          movementType: 'quick_adjust',
          delta: nextStock - prevStock,
          prevStock,
          nextStock,
          reason: 'Quick adjust',
          createdAt: updatedAt,
        });
        tracker.syncPromise = created;
        created.then((row) => {
          if (row?.id && tracker.movementId === tempId) {
            tracker.movementId = row.id;
          }
        });
      }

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
    [
      products,
      useCloud,
      isLive,
      user?.id,
      recordMovement,
      patchMovement,
      removeMovement,
      nextLocalMovementId,
      addStockBatch,
      consumeStockFifo,
    ]
  );

  const setStock = useCallback(
    async (id, nextValue, meta = {}) => {
      const safeStock = Math.max(0, Math.round(Number(nextValue) || 0));
      const previous = products.find((p) => p.id === id);
      const prevStock = Math.max(0, Math.round(Number(previous?.stock) || 0));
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

      quickAdjustTrackRef.current.delete(id);
      if (previous && safeStock !== prevStock) {
        const delta = safeStock - prevStock;
        if (!meta?.skipBatch) {
          if (delta > 0) {
            addStockBatch({
              productId: id,
              qty: delta,
              unitCost:
                meta.unitCost !== undefined
                  ? Number(meta.unitCost)
                  : Number(previous.price) || 0,
              source:
                meta.movementType === 'purchase'
                  ? 'purchase'
                  : meta.movementType === 'void_restore'
                  ? 'void_restore'
                  : 'manual_add',
              purchaseId: meta.purchaseId || null,
              receivedAt: updatedAt,
            });
          } else {
            consumeStockFifo(id, Math.abs(delta));
          }
        }
        if (!meta?.skipMovement) {
          recordMovement({
            productId: id,
            movementType:
              meta.movementType || (delta > 0 ? 'manual_add' : 'manual_remove'),
            delta,
            prevStock,
            nextStock: safeStock,
            reason: meta.reason || '',
            note: meta.note || '',
            saleId: meta.saleId || null,
            purchaseId: meta.purchaseId || null,
            referenceLabel: meta.referenceLabel || '',
            createdAt: updatedAt,
          });
        }
      }
    },
    [
      products,
      useCloud,
      isLive,
      user?.id,
      recordMovement,
      addStockBatch,
      consumeStockFifo,
    ]
  );

  const updateProductPrice = useCallback(
    async (id, nextValue, { previousPrice } = {}) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const safePrice = Math.max(0, Number(nextValue) || 0);
      const resolvedPrev =
        previousPrice !== undefined
          ? previousPrice === null
            ? null
            : Math.max(0, Number(previousPrice) || 0)
          : Math.max(0, Number(target.price) || 0);
      const updatedAt = new Date().toISOString();

      setProducts((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                price: safePrice,
                previousPrice: resolvedPrev,
                updatedAt,
              }
            : item
        )
      );

      if (useCloud && isLive && user?.id) {
        const { error } = await supabase
          .from('products')
          .update({ price: safePrice, previous_price: resolvedPrev })
          .eq('id', id)
          .eq('user_id', user.id);
        if (error) {
          console.warn('Could not sync updated fixture price:', error.message);
          setProducts((prev) =>
            prev.map((item) => (item.id === id ? target : item))
          );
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
      quickAdjustTrackRef.current.delete(id);
      setProducts((prev) => prev.filter((item) => item.id !== id));
      setMovements((prev) => prev.filter((m) => m.productId !== id));
      setBatches((prev) => prev.filter((b) => b.productId !== id));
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
          if (mapped.stock > 0) {
            recordMovement({
              productId: mapped.id,
              movementType: 'initial',
              delta: mapped.stock,
              prevStock: 0,
              nextStock: mapped.stock,
              reason: 'Restored fixture',
            });
            addStockBatch({
              productId: mapped.id,
              qty: mapped.stock,
              unitCost: mapped.price,
              source: 'initial',
            });
          }
        }
      } else {
        setProducts((prev) => {
          if (prev.some((p) => p.id === product.id)) return prev;
          return [product, ...prev];
        });
        if (Number(product.stock) > 0) {
          recordMovement({
            productId: product.id,
            movementType: 'initial',
            delta: Number(product.stock),
            prevStock: 0,
            nextStock: Number(product.stock),
            reason: 'Restored fixture',
          });
          addStockBatch({
            productId: product.id,
            qty: Number(product.stock),
            unitCost: Number(product.price) || 0,
            source: 'initial',
          });
        }
      }
    },
    [useCloud, isLive, user?.id, recordMovement, addStockBatch]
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

  const getProductBatches = useCallback(
    (productId) =>
      sortBatchesFifo(batches.filter((b) => b.productId === productId)),
    [batches]
  );

  const getProductStockValue = useCallback(
    (productId, fallbackProduct = null) => {
      const product =
        products.find((p) => p.id === productId) || fallbackProduct;
      const productBatches = batches.filter((b) => b.productId === productId);
      return computeProductStockValue(product, productBatches);
    },
    [products, batches]
  );

  const getProductMovements = useCallback(
    (productId) =>
      movements
        .filter((m) => m.productId === productId)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [movements]
  );

  const stats = useMemo(() => {
    let totalItems = 0;
    let totalValue = 0;
    const lowStockItems = [];
    const outOfStockItems = [];
    const categoryTotals = {};

    const batchesByProduct = new Map();
    for (const b of batches) {
      if ((Number(b.remainingQty) || 0) <= 0) continue;
      if (!batchesByProduct.has(b.productId)) {
        batchesByProduct.set(b.productId, []);
      }
      batchesByProduct.get(b.productId).push(b);
    }

    for (const item of products) {
      const qty = Number(item.stock) || 0;
      const itemValue = computeProductStockValue(
        item,
        batchesByProduct.get(item.id) || []
      );
      totalItems += qty;
      totalValue += itemValue;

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
      categoryTotals[cat].value += itemValue;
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
  }, [products, batches]);

  const value = useMemo(
    () => ({
      products,
      categories,
      movements,
      batches,
      loading,
      isLive,
      syncError,
      stats,
      refresh,
      addProduct,
      updateProduct,
      adjustStock,
      setStock,
      updateProductPrice,
      getProductMovements,
      getProductBatches,
      getProductStockValue,
      addStockBatch,
      consumeStockFifo,
      restoreStockBatches,
      deductPurchaseBatch,
      deleteProduct,
      restoreProduct,
      addCategory,
      updateCategory,
      deleteCategory,
      restoreCategory,
    }),
    [
      products,
      categories,
      movements,
      batches,
      loading,
      isLive,
      syncError,
      stats,
      refresh,
      addProduct,
      updateProduct,
      adjustStock,
      setStock,
      updateProductPrice,
      getProductMovements,
      getProductBatches,
      getProductStockValue,
      addStockBatch,
      consumeStockFifo,
      restoreStockBatches,
      deductPurchaseBatch,
      deleteProduct,
      restoreProduct,
      addCategory,
      updateCategory,
      deleteCategory,
      restoreCategory,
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

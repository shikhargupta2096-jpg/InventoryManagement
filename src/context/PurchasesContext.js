import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { isSupabaseConfigured, supabase } from '../config/supabase';
import { useAuth } from './AuthContext';
import { useInventory } from './InventoryContext';
import {
  calculatePurchaseTotals,
  formatPurchaseNumber,
  getFyQuarter,
  isInQuarter,
  parsePurchaseSequence,
} from '../utils/gstReport';
import {
  fromDbPurchase,
  fromDbPurchaseItem,
  toDbPurchase,
  toDbPurchaseItem,
} from '../utils/supabaseMappers';
import { round2 } from '../utils/salesMath';

const PurchasesContext = createContext(null);

export function PurchasesProvider({ children }) {
  const { user, demoMode } = useAuth();
  const {
    products,
    isLive,
    setStock,
    updateProductPrice,
    addStockBatch,
    deductPurchaseBatch,
  } = useInventory();
  const useCloud =
    isSupabaseConfigured && Boolean(supabase) && Boolean(user) && !demoMode;

  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchPurchases = useCallback(async (activeUserId) => {
    const [purRes, itemsRes] = await Promise.all([
      supabase
        .from('purchases')
        .select('*')
        .eq('user_id', activeUserId)
        .order('purchased_at', { ascending: false }),
      supabase.from('purchase_items').select('*').eq('user_id', activeUserId),
    ]);

    if (purRes.error) throw purRes.error;
    if (itemsRes.error) throw itemsRes.error;

    const itemsByPurchase = new Map();
    (itemsRes.data || []).forEach((rawItem) => {
      const mapped = fromDbPurchaseItem(rawItem);
      if (!mapped) return;
      if (!itemsByPurchase.has(mapped.purchaseId)) {
        itemsByPurchase.set(mapped.purchaseId, []);
      }
      itemsByPurchase.get(mapped.purchaseId).push(mapped);
    });

    return (purRes.data || [])
      .map((row) => fromDbPurchase(row, itemsByPurchase.get(row.id) || []))
      .filter(Boolean);
  }, []);

  useEffect(() => {
    if (!useCloud || !user?.id) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const activeUserId = user.id;
    setLoading(true);

    fetchPurchases(activeUserId)
      .then((list) => {
        if (!mounted) return;
        setPurchases(list);
        setLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        console.warn('Could not fetch purchases:', err?.message);
        setLoading(false);
      });

    let channel = null;
    try {
      channel = supabase
        .channel(`lumina-purchases-${activeUserId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'purchases',
            filter: `user_id=eq.${activeUserId}`,
          },
          () => {
            fetchPurchases(activeUserId)
              .then((list) => {
                if (mounted) setPurchases(list);
              })
              .catch(() => {});
          }
        )
        .subscribe();
    } catch (err) {
      console.warn('Purchases realtime setup skipped:', err?.message);
    }

    return () => {
      mounted = false;
      if (channel) {
        try {
          supabase.removeChannel?.(channel);
        } catch {}
      }
    };
  }, [useCloud, user?.id, fetchPurchases]);

  const refreshPurchases = useCallback(() => {
    if (!useCloud || !user?.id) return Promise.resolve();
    setLoading(true);
    return fetchPurchases(user.id)
      .then((list) => setPurchases(list))
      .catch((err) => console.warn('Could not refresh purchases:', err?.message))
      .finally(() => setLoading(false));
  }, [useCloud, user?.id, fetchPurchases]);

  const getNextPurchaseNumber = useCallback(() => {
    const year = new Date().getFullYear();
    const maxSeq = purchases.reduce(
      (max, p) => Math.max(max, parsePurchaseSequence(p.purchaseNumber, year)),
      0
    );
    return formatPurchaseNumber(maxSeq + 1);
  }, [purchases]);

  const recordPurchase = useCallback(
    async ({
      items,
      supplierBillNumber = '',
      purchasedAt,
      supplierName = '',
      supplierPhone = '',
      supplierGstin = '',
      note = '',
      discountType = 'flat',
      discountValue = 0,
      gstEnabled = true,
      gstRate = 18,
      gstInclusive = false,
      isInterstate = false,
      paymentMode = 'Bank',
      paymentStatus = 'Paid',
    }) => {
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('Add at least one fixture to record a purchase.');
      }

      const totals = calculatePurchaseTotals({
        items,
        discountType,
        discountValue,
        gstEnabled,
        gstRate,
        gstInclusive,
        isInterstate,
      });

      const billDateIso = purchasedAt || new Date().toISOString();
      const purchaseNumber = getNextPurchaseNumber();

      // Track stock additions & whether each line changes the product's cost price
      const qtyAddedByProduct = new Map();
      const latestCostByProduct = new Map();

      const itemsWithMeta = totals.items.map((item) => {
        const product = item.productId
          ? products.find((p) => p.id === item.productId)
          : null;
        const prevPrice = product ? round2(Number(product.price) || 0) : null;
        const newCost = round2(Number(item.unitCost) || 0);
        const priceChanged =
          Boolean(product) && newCost !== prevPrice;

        if (item.productId) {
          qtyAddedByProduct.set(
            item.productId,
            (qtyAddedByProduct.get(item.productId) || 0) + item.qty
          );
          if (priceChanged) {
            latestCostByProduct.set(item.productId, {
              prevPrice,
              newCost,
            });
          }
        }

        return {
          ...item,
          prevProductPrice: priceChanged ? prevPrice : null,
          priceUpdated: priceChanged,
        };
      });

      const draft = {
        purchaseNumber,
        supplierBillNumber: supplierBillNumber.trim(),
        purchasedAt: billDateIso,
        supplierName: supplierName.trim(),
        supplierPhone: supplierPhone.trim(),
        supplierGstin: supplierGstin.trim().toUpperCase(),
        note: note.trim(),
        paymentMode,
        paymentStatus,
        subtotal: totals.subtotal,
        discountType: totals.discountType,
        discountValue: totals.discountValue,
        discountAmount: totals.discountAmount,
        taxableAmount: totals.taxableAmount,
        gstEnabled: totals.gstEnabled,
        gstRate: totals.gstRate,
        gstInclusive: totals.gstInclusive,
        isInterstate: totals.isInterstate,
        cgstAmount: totals.cgstAmount,
        sgstAmount: totals.sgstAmount,
        igstAmount: totals.igstAmount,
        grandTotal: totals.grandTotal,
        status: 'completed',
        voidedAt: null,
      };

      let savedPurchase;

      if (useCloud && isLive && user?.id) {
        const { data: insertedPur, error: purErr } = await supabase
          .from('purchases')
          .insert(toDbPurchase(draft, user.id))
          .select('*')
          .single();
        if (purErr) throw purErr;

        const dbItems = itemsWithMeta.map((it) =>
          toDbPurchaseItem(it, insertedPur.id, user.id)
        );
        const { data: insertedItems, error: itemsErr } = await supabase
          .from('purchase_items')
          .insert(dbItems)
          .select('*');
        if (itemsErr) throw itemsErr;

        savedPurchase = fromDbPurchase(
          insertedPur,
          (insertedItems || []).map(fromDbPurchaseItem).filter(Boolean)
        );
      } else {
        const localId = `pur-${Date.now()}`;
        savedPurchase = {
          id: localId,
          ...draft,
          items: itemsWithMeta.map((it, idx) => ({
            id: `${localId}-item-${idx}`,
            purchaseId: localId,
            ...it,
          })),
        };
      }

      const purchaseRefId =
        useCloud && isLive && user?.id ? savedPurchase.id : null;
      const supplierNote = savedPurchase.supplierName
        ? savedPurchase.supplierBillNumber
          ? `${savedPurchase.supplierName} · Bill ${savedPurchase.supplierBillNumber}`
          : savedPurchase.supplierName
        : savedPurchase.supplierBillNumber
        ? `Bill ${savedPurchase.supplierBillNumber}`
        : 'Supplier purchase';

      // Stock in (new FIFO batch per line) & update product cost price (preserving single previous_price)
      const updates = [];
      totals.items.forEach((item) => {
        if (!item.productId) return;
        updates.push(
          addStockBatch({
            productId: item.productId,
            qty: item.qty,
            unitCost: item.unitCost,
            source: 'purchase',
            purchaseId: savedPurchase.id,
            receivedAt: billDateIso,
          })
        );
      });
      qtyAddedByProduct.forEach((addedQty, productId) => {
        const product = products.find((p) => p.id === productId);
        const currentStock = Math.max(0, Number(product?.stock) || 0);
        updates.push(
          setStock(productId, currentStock + addedQty, {
            movementType: 'purchase',
            reason: `Purchase ${savedPurchase.purchaseNumber}`,
            note: supplierNote,
            purchaseId: purchaseRefId,
            referenceLabel: savedPurchase.purchaseNumber,
            skipBatch: true,
          })
        );
      });
      latestCostByProduct.forEach(({ prevPrice, newCost }, productId) => {
        updates.push(
          updateProductPrice(productId, newCost, { previousPrice: prevPrice })
        );
      });
      await Promise.all(updates);

      setPurchases((prev) => [savedPurchase, ...prev]);
      return savedPurchase;
    },
    [
      products,
      getNextPurchaseNumber,
      useCloud,
      isLive,
      user?.id,
      setStock,
      updateProductPrice,
      addStockBatch,
    ]
  );

  const updatePurchasePaymentStatus = useCallback(
    async (purchaseId, nextStatus) => {
      const target = purchases.find((p) => p.id === purchaseId);
      if (!target || target.status === 'voided') return;

      if (useCloud && isLive && user?.id) {
        const { error } = await supabase
          .from('purchases')
          .update({ payment_status: nextStatus })
          .eq('id', purchaseId)
          .eq('user_id', user.id);
        if (error) throw error;
      }

      setPurchases((prev) =>
        prev.map((p) =>
          p.id === purchaseId ? { ...p, paymentStatus: nextStatus } : p
        )
      );
    },
    [purchases, useCloud, isLive, user?.id]
  );

  const voidPurchase = useCallback(
    async (purchaseId) => {
      const target = purchases.find((p) => p.id === purchaseId);
      if (!target || target.status === 'voided') return null;
      const voidedAt = new Date().toISOString();

      if (useCloud && isLive && user?.id) {
        const { error } = await supabase
          .from('purchases')
          .update({ status: 'voided', voided_at: voidedAt })
          .eq('id', purchaseId)
          .eq('user_id', user.id);
        if (error) throw error;
      }

      const deductByProduct = new Map();
      const rollbackPriceByProduct = new Map();

      (target.items || []).forEach((it) => {
        if (!it.productId) return;
        deductByProduct.set(
          it.productId,
          (deductByProduct.get(it.productId) || 0) + (Number(it.qty) || 0)
        );
        if (it.priceUpdated && it.prevProductPrice !== null && it.prevProductPrice !== undefined) {
          if (!rollbackPriceByProduct.has(it.productId)) {
            rollbackPriceByProduct.set(it.productId, {
              purchaseRate: round2(Number(it.unitCost) || 0),
              prevPrice: round2(Number(it.prevProductPrice) || 0),
            });
          }
        }
      });

      const purchaseRefId = useCloud && isLive && user?.id ? target.id : null;
      const ops = [];

      deductByProduct.forEach((removeQty, productId) => {
        const current = products.find((p) => p.id === productId);
        if (!current) return;
        const nextStock = Math.max(0, (Number(current.stock) || 0) - removeQty);
        deductPurchaseBatch(productId, target.id, removeQty);
        ops.push(
          setStock(productId, nextStock, {
            movementType: 'purchase_void',
            reason: `Voided ${target.purchaseNumber}`,
            note: 'Removed purchased stock',
            purchaseId: purchaseRefId,
            referenceLabel: target.purchaseNumber,
            skipBatch: true,
          })
        );
      });

      rollbackPriceByProduct.forEach(({ purchaseRate, prevPrice }, productId) => {
        const current = products.find((p) => p.id === productId);
        if (!current) return;
        if (round2(Number(current.price) || 0) === purchaseRate) {
          ops.push(
            updateProductPrice(productId, prevPrice, { previousPrice: null })
          );
        }
      });

      await Promise.all(ops);

      setPurchases((prev) =>
        prev.map((p) =>
          p.id === purchaseId ? { ...p, status: 'voided', voidedAt } : p
        )
      );
      return target;
    },
    [
      purchases,
      products,
      useCloud,
      isLive,
      user?.id,
      setStock,
      updateProductPrice,
      deductPurchaseBatch,
    ]
  );

  const currentQuarterPurchaseSummary = useMemo(() => {
    const q = getFyQuarter(new Date());
    let spend = 0;
    let inputGst = 0;
    let units = 0;
    let count = 0;
    let pendingAmount = 0;

    for (const p of purchases) {
      if (p.status === 'voided') continue;
      if (!isInQuarter(p.purchasedAt, q)) continue;
      count += 1;
      spend = round2(spend + (Number(p.grandTotal) || 0));
      units += (p.items || []).reduce((sum, l) => sum + (Number(l.qty) || 0), 0);
      if (p.gstEnabled) {
        inputGst = round2(
          inputGst +
            (Number(p.cgstAmount) || 0) +
            (Number(p.sgstAmount) || 0) +
            (Number(p.igstAmount) || 0)
        );
      }
      if (p.paymentStatus === 'Pending') {
        pendingAmount = round2(pendingAmount + (Number(p.grandTotal) || 0));
      }
    }

    return { quarter: q, spend, inputGst, units, count, pendingAmount };
  }, [purchases]);

  const value = useMemo(
    () => ({
      purchases,
      loading,
      currentQuarterPurchaseSummary,
      refreshPurchases,
      recordPurchase,
      updatePurchasePaymentStatus,
      voidPurchase,
    }),
    [
      purchases,
      loading,
      currentQuarterPurchaseSummary,
      refreshPurchases,
      recordPurchase,
      updatePurchasePaymentStatus,
      voidPurchase,
    ]
  );

  return (
    <PurchasesContext.Provider value={value}>
      {children}
    </PurchasesContext.Provider>
  );
}

export function usePurchases() {
  const ctx = useContext(PurchasesContext);
  if (!ctx) {
    throw new Error('usePurchases must be used within a PurchasesProvider');
  }
  return ctx;
}

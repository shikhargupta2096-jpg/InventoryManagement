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
  calculateSaleTotals,
  formatInvoiceNumber,
  isSameMonth,
  parseInvoiceSequence,
  round2,
} from '../utils/salesMath';
import {
  fromDbSale,
  fromDbSaleItem,
  toDbSale,
  toDbSaleItem,
} from '../utils/supabaseMappers';
import { consumeFifoBatches } from '../utils/stockBatches';

const SalesContext = createContext(null);

export function SalesProvider({ children }) {
  const { user, demoMode } = useAuth();
  const {
    products,
    isLive,
    setStock,
    getProductBatches,
    consumeStockFifo,
    restoreStockBatches,
  } = useInventory();
  const useCloud =
    isSupabaseConfigured && Boolean(supabase) && Boolean(user) && !demoMode;

  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchSales = useCallback(async (activeUserId) => {
    const [salesRes, itemsRes] = await Promise.all([
      supabase
        .from('sales')
        .select('*')
        .eq('user_id', activeUserId)
        .order('sold_at', { ascending: false }),
      supabase
        .from('sale_items')
        .select('*')
        .eq('user_id', activeUserId),
    ]);

    if (salesRes.error) throw salesRes.error;
    if (itemsRes.error) throw itemsRes.error;

    const itemsBySale = new Map();
    (itemsRes.data || []).forEach((rawItem) => {
      const mapped = fromDbSaleItem(rawItem);
      if (!mapped) return;
      if (!itemsBySale.has(mapped.saleId)) {
        itemsBySale.set(mapped.saleId, []);
      }
      itemsBySale.get(mapped.saleId).push(mapped);
    });

    return (salesRes.data || [])
      .map((row) => fromDbSale(row, itemsBySale.get(row.id) || []))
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

    fetchSales(activeUserId)
      .then((list) => {
        if (!mounted) return;
        setSales(list);
        setLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        console.warn('Could not fetch sales:', err?.message);
        setLoading(false);
      });

    let channel = null;
    try {
      channel = supabase
        .channel(`lumina-sales-${activeUserId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'sales',
            filter: `user_id=eq.${activeUserId}`,
          },
          () => {
            fetchSales(activeUserId)
              .then((list) => {
                if (mounted) setSales(list);
              })
              .catch(() => {});
          }
        )
        .subscribe();
    } catch (err) {
      console.warn('Sales realtime setup skipped:', err?.message);
    }

    return () => {
      mounted = false;
      if (channel) {
        try {
          supabase.removeChannel?.(channel);
        } catch {}
      }
    };
  }, [useCloud, user?.id, fetchSales]);

  const refreshSales = useCallback(() => {
    if (!useCloud || !user?.id) return Promise.resolve();
    setLoading(true);
    return fetchSales(user.id)
      .then((list) => setSales(list))
      .catch((err) => console.warn('Could not refresh sales:', err?.message))
      .finally(() => setLoading(false));
  }, [useCloud, user?.id, fetchSales]);

  const getNextInvoiceNumber = useCallback(() => {
    const year = new Date().getFullYear();
    const maxSeq = sales.reduce(
      (max, s) => Math.max(max, parseInvoiceSequence(s.invoiceNumber, year)),
      0
    );
    return formatInvoiceNumber(maxSeq + 1);
  }, [sales]);

  const recordSale = useCallback(
    async ({
      items,
      discountType = 'flat',
      discountValue = 0,
      gstEnabled = false,
      gstRate = 18,
      gstInclusive = true,
      isInterstate = false,
      customerName = '',
      customerPhone = '',
      customerAddress = '',
      customerGstin = '',
      note = '',
      paymentMode = 'UPI',
      paymentStatus = 'Paid',
    }) => {
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('Add at least one fixture to record a sale.');
      }

      const totals = calculateSaleTotals({
        items,
        discountType,
        discountValue,
        gstEnabled,
        gstRate,
        gstInclusive,
        isInterstate,
      });

      // Compute exact stock deduction & FIFO batch cost per line (caps deduction at stock for backorders)
      const runningStock = new Map();
      const workingBatches = new Map();
      products.forEach((p) => {
        runningStock.set(p.id, Math.max(0, Number(p.stock) || 0));
        workingBatches.set(
          p.id,
          getProductBatches(p.id).map((b) => ({ ...b }))
        );
      });

      let exactTotalCost = 0;
      const itemsWithDeduction = totals.items.map((item) => {
        const available = item.productId
          ? runningStock.get(item.productId) ?? 0
          : 0;
        const deductedQty = item.productId
          ? Math.min(item.qty, available)
          : 0;
        const fallbackUnitCost = Math.max(0, round2(item.costPrice));
        let fifoAllocations = [];
        let lineTotalCost = round2(item.qty * fallbackUnitCost);

        if (item.productId) {
          runningStock.set(item.productId, Math.max(0, available - deductedQty));
          const availBatches = workingBatches.get(item.productId) || [];
          const hasActiveBatches = availBatches.some(
            (b) => (Number(b.remainingQty) || 0) > 0
          );
          if (deductedQty > 0 && hasActiveBatches) {
            const fifo = consumeFifoBatches(availBatches, deductedQty);
            fifoAllocations = fifo.allocations;
            const updateMap = new Map(
              fifo.updates.map((u) => [u.id, u.remainingQty])
            );
            workingBatches.set(
              item.productId,
              availBatches.map((b) =>
                updateMap.has(b.id)
                  ? { ...b, remainingQty: updateMap.get(b.id) }
                  : b
              )
            );
            const uncoveredQty = Math.max(0, item.qty - fifo.totalDeducted);
            lineTotalCost = round2(fifo.totalCost + uncoveredQty * fallbackUnitCost);
          }
        }

        exactTotalCost = round2(exactTotalCost + lineTotalCost);
        const blendedCostPrice =
          item.qty > 0 ? round2(lineTotalCost / item.qty) : fallbackUnitCost;

        return {
          ...item,
          costPrice: blendedCostPrice,
          deductedQty,
          batchAllocations: fifoAllocations,
        };
      });

      const exactProfit = round2(totals.taxableAmount - exactTotalCost);

      const invoiceNumber = getNextInvoiceNumber();
      const soldAt = new Date().toISOString();

      const saleDraft = {
        invoiceNumber,
        soldAt,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        customerGstin: customerGstin.trim().toUpperCase(),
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
        totalCost: exactTotalCost,
        profit: exactProfit,
        status: 'completed',
        voidedAt: null,
      };

      let savedSale;

      if (useCloud && isLive && user?.id) {
        const { data: insertedSale, error: saleErr } = await supabase
          .from('sales')
          .insert(toDbSale(saleDraft, user.id))
          .select('*')
          .single();
        if (saleErr) throw saleErr;

        const dbItems = itemsWithDeduction.map((it) =>
          toDbSaleItem(it, insertedSale.id, user.id)
        );
        const { data: insertedItems, error: itemsErr } = await supabase
          .from('sale_items')
          .insert(dbItems)
          .select('*');
        if (itemsErr) throw itemsErr;

        savedSale = fromDbSale(
          insertedSale,
          (insertedItems || []).map(fromDbSaleItem).filter(Boolean)
        );
      } else {
        const localId = `sale-${Date.now()}`;
        savedSale = {
          id: localId,
          ...saleDraft,
          items: itemsWithDeduction.map((it, idx) => ({
            id: `${localId}-item-${idx}`,
            saleId: localId,
            ...it,
          })),
        };
      }

      // Deduct stock once per affected product using final running total
      const touchedIds = new Set(
        itemsWithDeduction
          .filter((it) => it.productId && it.deductedQty > 0)
          .map((it) => it.productId)
      );
      const qtyByProduct = new Map();
      const deductedByProduct = new Map();
      itemsWithDeduction.forEach((it) => {
        if (!it.productId) return;
        qtyByProduct.set(
          it.productId,
          (qtyByProduct.get(it.productId) || 0) + (Number(it.qty) || 0)
        );
        deductedByProduct.set(
          it.productId,
          (deductedByProduct.get(it.productId) || 0) + (Number(it.deductedQty) || 0)
        );
      });
      const saleRefId =
        useCloud && isLive && user?.id ? savedSale.id : null;
      await Promise.all(
        [...touchedIds].map((productId) => {
          const soldQty = qtyByProduct.get(productId) || 0;
          const deducted = deductedByProduct.get(productId) || 0;
          const shortNote =
            soldQty > deducted
              ? `${soldQty} sold, ${deducted} deducted (backorder)`
              : savedSale.customerName
              ? `Customer: ${savedSale.customerName}`
              : 'Walk-in Customer';
          consumeStockFifo(productId, deducted);
          return setStock(productId, runningStock.get(productId), {
            movementType: 'sale',
            reason: `Sale ${savedSale.invoiceNumber}`,
            note: shortNote,
            saleId: saleRefId,
            referenceLabel: savedSale.invoiceNumber,
            skipBatch: true,
          });
        })
      );

      setSales((prev) => [savedSale, ...prev]);
      return savedSale;
    },
    [
      products,
      getNextInvoiceNumber,
      useCloud,
      isLive,
      user?.id,
      setStock,
      getProductBatches,
      consumeStockFifo,
    ]
  );

  const updatePaymentStatus = useCallback(
    async (saleId, nextStatus) => {
      const target = sales.find((s) => s.id === saleId);
      if (!target || target.status === 'voided') return;

      if (useCloud && isLive && user?.id) {
        const { error } = await supabase
          .from('sales')
          .update({ payment_status: nextStatus })
          .eq('id', saleId)
          .eq('user_id', user.id);
        if (error) throw error;
      }

      setSales((prev) =>
        prev.map((s) =>
          s.id === saleId ? { ...s, paymentStatus: nextStatus } : s
        )
      );
    },
    [sales, useCloud, isLive, user?.id]
  );

  const voidSale = useCallback(
    async (saleId) => {
      const target = sales.find((s) => s.id === saleId);
      if (!target || target.status === 'voided') return null;
      const voidedAt = new Date().toISOString();

      if (useCloud && isLive && user?.id) {
        const { error } = await supabase
          .from('sales')
          .update({ status: 'voided', voided_at: voidedAt })
          .eq('id', saleId)
          .eq('user_id', user.id);
        if (error) throw error;
      }

      // Accumulate exact deductedQty & FIFO batch allocations per product so repeated lines restore accurately
      const restoreMap = new Map();
      const allocMap = new Map();
      (target.items || []).forEach((it) => {
        if (it.productId && it.deductedQty > 0) {
          restoreMap.set(
            it.productId,
            (restoreMap.get(it.productId) || 0) + it.deductedQty
          );
          if (!allocMap.has(it.productId)) {
            allocMap.set(it.productId, []);
          }
          if (Array.isArray(it.batchAllocations) && it.batchAllocations.length > 0) {
            allocMap.get(it.productId).push(...it.batchAllocations);
          } else {
            allocMap.get(it.productId).push({
              batchId: null,
              qty: it.deductedQty,
              unitCost: Number(it.costPrice) || 0,
            });
          }
        }
      });

      const saleRefId = useCloud && isLive && user?.id ? target.id : null;
      await Promise.all(
        [...restoreMap.entries()].map(([productId, restoreQty]) => {
          const current = products.find((p) => p.id === productId);
          if (!current) return Promise.resolve();
          restoreStockBatches(productId, allocMap.get(productId) || []);
          return setStock(
            productId,
            (Number(current.stock) || 0) + restoreQty,
            {
              movementType: 'void_restore',
              reason: `Voided ${target.invoiceNumber}`,
              note: 'Restored deducted stock',
              saleId: saleRefId,
              referenceLabel: target.invoiceNumber,
              skipBatch: true,
            }
          );
        })
      );

      setSales((prev) =>
        prev.map((s) =>
          s.id === saleId ? { ...s, status: 'voided', voidedAt } : s
        )
      );
      return target;
    },
    [
      sales,
      products,
      useCloud,
      isLive,
      user?.id,
      setStock,
      restoreStockBatches,
    ]
  );

  const monthlySummary = useMemo(() => {
    const now = new Date();
    let revenue = 0;
    let profit = 0;
    let pendingAmount = 0;
    let count = 0;

    for (const s of sales) {
      if (s.status === 'voided') continue;
      if (!isSameMonth(s.soldAt, now)) continue;
      count += 1;
      revenue = round2(revenue + (Number(s.grandTotal) || 0));
      profit = round2(profit + (Number(s.profit) || 0));
      if (s.paymentStatus === 'Pending') {
        pendingAmount = round2(pendingAmount + (Number(s.grandTotal) || 0));
      }
    }

    return { revenue, profit, pendingAmount, count };
  }, [sales]);

  const value = useMemo(
    () => ({
      sales,
      loading,
      monthlySummary,
      refreshSales,
      recordSale,
      updatePaymentStatus,
      voidSale,
    }),
    [
      sales,
      loading,
      monthlySummary,
      refreshSales,
      recordSale,
      updatePaymentStatus,
      voidSale,
    ]
  );

  return (
    <SalesContext.Provider value={value}>{children}</SalesContext.Provider>
  );
}

export function useSales() {
  const ctx = useContext(SalesContext);
  if (!ctx) {
    throw new Error('useSales must be used within a SalesProvider');
  }
  return ctx;
}

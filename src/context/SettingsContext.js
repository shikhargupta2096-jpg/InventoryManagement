import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  formatCurrency,
} from '../utils/constants';

const STORAGE_KEY_CURRENCY = '@lighting_inventory_currency';
const STORAGE_KEY_MIN_STOCK = '@lighting_inventory_default_min_stock';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [currency, setCurrencyState] = useState(DEFAULT_CURRENCY);
  const [defaultMinStock, setDefaultMinStockState] = useState(5);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY_CURRENCY),
      AsyncStorage.getItem(STORAGE_KEY_MIN_STOCK),
    ])
      .then(([savedCurrency, savedMinStock]) => {
        if (!mounted) return;
        if (
          savedCurrency &&
          CURRENCIES.some((c) => c.key === savedCurrency)
        ) {
          setCurrencyState(savedCurrency);
        }
        if (savedMinStock !== null) {
          const parsed = parseInt(savedMinStock, 10);
          if (!Number.isNaN(parsed) && parsed >= 0) {
            setDefaultMinStockState(parsed);
          }
        }
      })
      .catch((err) => {
        console.warn('Could not load settings:', err?.message);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const setCurrency = useCallback((nextSymbol) => {
    if (!CURRENCIES.some((c) => c.key === nextSymbol)) return;
    setCurrencyState(nextSymbol);
    AsyncStorage.setItem(STORAGE_KEY_CURRENCY, nextSymbol).catch((err) => {
      console.warn('Could not save currency:', err?.message);
    });
  }, []);

  const setDefaultMinStock = useCallback((nextVal) => {
    const safe = Math.max(0, Math.min(999, Math.round(Number(nextVal) || 0)));
    setDefaultMinStockState(safe);
    AsyncStorage.setItem(STORAGE_KEY_MIN_STOCK, String(safe)).catch((err) => {
      console.warn('Could not save default min stock:', err?.message);
    });
  }, []);

  const formatMoney = useCallback(
    (amount) => formatCurrency(amount, currency),
    [currency]
  );

  const value = useMemo(
    () => ({
      currency,
      setCurrency,
      defaultMinStock,
      setDefaultMinStock,
      formatMoney,
    }),
    [currency, setCurrency, defaultMinStock, setDefaultMinStock, formatMoney]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
}

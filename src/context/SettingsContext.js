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
  DEFAULT_BUSINESS_PROFILE,
  DEFAULT_CURRENCY,
  DEFAULT_QUOTE_MARKUP,
  formatCurrency,
} from '../utils/constants';

const STORAGE_KEY_CURRENCY = '@lighting_inventory_currency';
const STORAGE_KEY_MIN_STOCK = '@lighting_inventory_default_min_stock';
const STORAGE_KEY_QUOTE_MARKUP = '@lighting_inventory_quote_markup';
const STORAGE_KEY_BUSINESS_PROFILE = '@lighting_inventory_business_profile';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [currency, setCurrencyState] = useState(DEFAULT_CURRENCY);
  const [defaultMinStock, setDefaultMinStockState] = useState(5);
  const [quoteMarkup, setQuoteMarkupState] = useState(DEFAULT_QUOTE_MARKUP);
  const [businessProfile, setBusinessProfileState] = useState(
    DEFAULT_BUSINESS_PROFILE
  );

  useEffect(() => {
    let mounted = true;
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY_CURRENCY),
      AsyncStorage.getItem(STORAGE_KEY_MIN_STOCK),
      AsyncStorage.getItem(STORAGE_KEY_QUOTE_MARKUP),
      AsyncStorage.getItem(STORAGE_KEY_BUSINESS_PROFILE),
    ])
      .then(([savedCurrency, savedMinStock, savedMarkup, savedProfile]) => {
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
        if (savedMarkup !== null) {
          const parsed = parseInt(savedMarkup, 10);
          if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 500) {
            setQuoteMarkupState(parsed);
          }
        }
        if (savedProfile) {
          try {
            const parsed = JSON.parse(savedProfile);
            if (parsed && typeof parsed === 'object') {
              setBusinessProfileState({
                name:
                  typeof parsed.name === 'string'
                    ? parsed.name
                    : DEFAULT_BUSINESS_PROFILE.name,
                phone:
                  typeof parsed.phone === 'string'
                    ? parsed.phone
                    : DEFAULT_BUSINESS_PROFILE.phone,
                address:
                  typeof parsed.address === 'string'
                    ? parsed.address
                    : DEFAULT_BUSINESS_PROFILE.address,
              });
            }
          } catch (err) {
            console.warn('Could not parse business profile:', err?.message);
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

  const setQuoteMarkup = useCallback((nextVal) => {
    const safe = Math.max(0, Math.min(500, Math.round(Number(nextVal) || 0)));
    setQuoteMarkupState(safe);
    AsyncStorage.setItem(STORAGE_KEY_QUOTE_MARKUP, String(safe)).catch(
      (err) => {
        console.warn('Could not save quote markup:', err?.message);
      }
    );
  }, []);

  const applyQuoteMarkup = useCallback(
    (amount) => {
      const base = Number(amount) || 0;
      return Math.round(base * (1 + quoteMarkup / 100) * 100) / 100;
    },
    [quoteMarkup]
  );

  const setBusinessProfile = useCallback((patch) => {
    setBusinessProfileState((prev) => {
      const next = {
        name: typeof patch?.name === 'string' ? patch.name : prev.name,
        phone: typeof patch?.phone === 'string' ? patch.phone : prev.phone,
        address:
          typeof patch?.address === 'string' ? patch.address : prev.address,
      };
      AsyncStorage.setItem(
        STORAGE_KEY_BUSINESS_PROFILE,
        JSON.stringify(next)
      ).catch((err) => {
        console.warn('Could not save business profile:', err?.message);
      });
      return next;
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
      quoteMarkup,
      setQuoteMarkup,
      applyQuoteMarkup,
      businessProfile,
      setBusinessProfile,
      formatMoney,
    }),
    [
      currency,
      setCurrency,
      defaultMinStock,
      setDefaultMinStock,
      quoteMarkup,
      setQuoteMarkup,
      applyQuoteMarkup,
      businessProfile,
      setBusinessProfile,
      formatMoney,
    ]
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

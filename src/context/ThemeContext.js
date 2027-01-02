import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkTheme, lightTheme } from '../utils/theme';

const STORAGE_KEY = '@lighting_inventory_theme_mode';
const CYCLE_ORDER = ['light', 'dark', 'system'];

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState('light');

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (mounted && saved && CYCLE_ORDER.includes(saved)) {
          setModeState(saved);
        }
      })
      .catch((err) => {
        console.warn('Could not load saved theme mode:', err?.message);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setMode = useCallback((nextMode) => {
    if (!CYCLE_ORDER.includes(nextMode)) return;
    setModeState(nextMode);
    AsyncStorage.setItem(STORAGE_KEY, nextMode).catch((err) => {
      console.warn('Could not save theme mode:', err?.message);
    });
  }, []);

  const cycleMode = useCallback(() => {
    setModeState((prev) => {
      const next = CYCLE_ORDER[(CYCLE_ORDER.indexOf(prev) + 1) % CYCLE_ORDER.length];
      AsyncStorage.setItem(STORAGE_KEY, next).catch((err) => {
        console.warn('Could not save theme mode:', err?.message);
      });
      return next;
    });
  }, []);

  const isDark = mode === 'system' ? systemScheme !== 'light' : mode === 'dark';
  const theme = isDark ? darkTheme : lightTheme;

  const value = useMemo(
    () => ({
      mode,
      isDark,
      theme,
      setMode,
      cycleMode,
    }),
    [mode, isDark, theme, setMode, cycleMode]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}

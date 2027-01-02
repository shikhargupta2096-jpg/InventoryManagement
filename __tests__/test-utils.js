import React from 'react';
import { render, act } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AuthProvider } from '../src/context/AuthContext';
import { SettingsProvider } from '../src/context/SettingsContext';
import { InventoryProvider } from '../src/context/InventoryContext';
import { SalesProvider } from '../src/context/SalesContext';
import { PurchasesProvider } from '../src/context/PurchasesContext';
import { ToastProvider } from '../src/context/ToastContext';
import {
  OverlayHostOutlet,
  OverlayHostProvider,
} from '../src/context/OverlayHostContext';
import {
  MOCK_PRODUCTS,
  buildOpeningBatches,
  buildOpeningMovements,
} from './fixtures';

export function createMockNavigation(overrides = {}) {
  return {
    navigate: jest.fn(),
    goBack: jest.fn(),
    setOptions: jest.fn(),
    emit: jest.fn(() => ({ defaultPrevented: false })),
    ...overrides,
  };
}

export function AllProviders({ children }) {
  const initialSeed = React.useMemo(
    () => ({
      products: MOCK_PRODUCTS,
      movements: buildOpeningMovements(MOCK_PRODUCTS),
      batches: buildOpeningBatches(MOCK_PRODUCTS),
    }),
    []
  );

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <SettingsProvider>
            <InventoryProvider initialSeed={initialSeed}>
              <SalesProvider>
                <PurchasesProvider>
                  <OverlayHostProvider>
                    <ToastProvider>
                      {children}
                      <OverlayHostOutlet />
                    </ToastProvider>
                  </OverlayHostProvider>
                </PurchasesProvider>
              </SalesProvider>
            </InventoryProvider>
          </SettingsProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * Renders UI inside all real app providers seeded with in-memory test fixtures.
 */
export async function renderWithProviders(
  ui,
  { waitForDemo = true, useFakeTimers = false } = {}
) {
  const manageTimers = !useFakeTimers;
  if (manageTimers) {
    jest.useFakeTimers();
  }
  let result;
  try {
    result = await render(ui, { wrapper: AllProviders });
    if (waitForDemo) {
      await act(async () => {
        jest.advanceTimersByTime(320);
      });
    }
    // Flush microtasks from AsyncStorage mock resolves
    await act(async () => {
      await Promise.resolve();
    });
  } finally {
    if (manageTimers) {
      jest.useRealTimers();
    }
  }
  return result;
}

export const SAMPLE_PRODUCT_HEALTHY = {
  id: 'p-1',
  name: 'Nordic Opal Pendant Fixture',
  sku: 'FIX-NP-2700',
  category: 'Fixture',
  wattage: '18W',
  colorTemp: '2700K',
  finish: 'Antique Gold',
  stock: 20,
  minStock: 8,
  price: 1000,
};

export const SAMPLE_PRODUCT_LOW = {
  id: 'p-2',
  name: 'Halo Linear LED Chandelier',
  sku: 'CHN-HL-3000',
  category: 'Chandelier',
  wattage: '48W',
  colorTemp: '3000K',
  finish: 'Brushed Brass',
  stock: 3,
  minStock: 6,
  price: 12500,
};

export const SAMPLE_PRODUCT_OUT = {
  id: 'p-3',
  name: 'Smart Dimmer Driver 120W',
  sku: 'ACC-DM-120',
  category: 'Accessory',
  wattage: '120W',
  colorTemp: '',
  finish: 'Matte Black',
  stock: 0,
  minStock: 10,
  price: 1800,
};

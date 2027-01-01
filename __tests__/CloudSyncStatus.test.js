import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../src/context/ThemeContext';
import { ToastProvider } from '../src/context/ToastContext';
import DashboardScreen from '../src/screens/DashboardScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import { createMockNavigation } from './test-utils';

const mockRefresh = jest.fn();
const mockSignOut = jest.fn();

jest.mock('../src/context/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({
    isSupabaseConfigured: true,
    user: { id: 'user-1', email: 'shikhar@example.com' },
    demoMode: false,
    signOut: mockSignOut,
    exitDemoMode: jest.fn(),
  }),
}));

jest.mock('../src/context/SettingsContext', () => ({
  SettingsProvider: ({ children }) => children,
  useSettings: () => ({
    currency: '₹',
    setCurrency: jest.fn(),
    defaultMinStock: 5,
    setDefaultMinStock: jest.fn(),
    quoteMarkup: 70,
    setQuoteMarkup: jest.fn(),
    applyQuoteMarkup: (n) => Math.round(n * 1.7 * 100) / 100,
    businessProfile: {
      name: 'LUMINA The Designer Light Store',
      phone: '+91 8317036078',
      address: 'Ram Nagar Colony Lakhimpur Kheri',
    },
    setBusinessProfile: jest.fn(),
    formatMoney: (n) => `₹${n}`,
  }),
}));

jest.mock('../src/context/InventoryContext', () => ({
  InventoryProvider: ({ children }) => children,
  useInventory: () => ({
    products: [],
    categories: [{ key: 'Bulb', label: 'Bulb', icon: 'bulb-outline' }],
    loading: false,
    isLive: false,
    syncError: 'Network request failed',
    stats: {
      totalItems: 0,
      totalSkus: 0,
      totalValue: 0,
      lowStockItems: [],
      outOfStockItems: [],
      lowStockCount: 0,
      outOfStockCount: 0,
      alertCount: 0,
      needsAttention: [],
      categoryBreakdown: [],
    },
    refresh: mockRefresh,
    adjustStock: jest.fn(),
    setStock: jest.fn(),
    resetDemoData: jest.fn(),
  }),
}));

jest.mock('../src/context/SalesContext', () => ({
  SalesProvider: ({ children }) => children,
  useSales: () => ({
    sales: [],
    loading: false,
    monthlySummary: { revenue: 0, profit: 0, pendingAmount: 0, count: 0 },
    refreshSales: jest.fn(),
    recordSale: jest.fn(),
    updatePaymentStatus: jest.fn(),
    voidSale: jest.fn(),
  }),
}));

jest.mock('../src/context/PurchasesContext', () => ({
  PurchasesProvider: ({ children }) => children,
  usePurchases: () => ({
    purchases: [],
    loading: false,
    currentQuarterPurchaseSummary: {
      spend: 0,
      inputGst: 0,
      units: 0,
      count: 0,
      pendingAmount: 0,
    },
    refreshPurchases: jest.fn(),
    recordPurchase: jest.fn(),
    updatePurchasePaymentStatus: jest.fn(),
    voidPurchase: jest.fn(),
  }),
}));

function Wrapper({ children }) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>{children}</ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('Signed-in cloud sync status labels', () => {
  test('Dashboard shows Offline instead of Demo when signed in with a sync error', async () => {
    const navigation = createMockNavigation();
    await render(<DashboardScreen navigation={navigation} />, {
      wrapper: Wrapper,
    });

    expect(screen.getByText('Offline')).toBeTruthy();
    expect(screen.queryByText('Demo')).toBeNull();
  });

  test('Settings shows Cloud Sync Offline, error detail, Retry Sync, and Sign Out — never Demo Mode', async () => {
    const navigation = createMockNavigation();
    await render(<SettingsScreen navigation={navigation} />, {
      wrapper: Wrapper,
    });

    expect(screen.getByText('Cloud Sync Offline')).toBeTruthy();
    expect(
      screen.getByText('Signed in as shikhar@example.com · Network request failed')
    ).toBeTruthy();
    expect(screen.getByText('Sign Out')).toBeTruthy();
    expect(screen.queryByText('Demo Mode (Not Signed In)')).toBeNull();
    expect(screen.queryByText('Reset Demo Data')).toBeNull();

    await fireEvent.press(screen.getByText('Retry Sync'));
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});

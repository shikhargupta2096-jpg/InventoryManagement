import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import StockHistoryScreen from '../src/screens/StockHistoryScreen';
import RecordSaleScreen from '../src/screens/RecordSaleScreen';
import { MOCK_PRODUCTS } from '../src/utils/constants';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('StockHistoryScreen UI', () => {
  test('renders opening balance for existing demo product', async () => {
    const navigation = createMockNavigation();
    const target = MOCK_PRODUCTS[1];

    await renderWithProviders(
      <StockHistoryScreen
        navigation={navigation}
        route={{ params: { productId: target.id, product: target } }}
      />
    );

    expect(screen.getByText(target.name)).toBeTruthy();
    expect(screen.getByText('Opening balance')).toBeTruthy();
    expect(screen.getByText('Total In')).toBeTruthy();
    expect(screen.getByText('Total Out')).toBeTruthy();
  });

  test('logs sale deduction and opens invoice detail modal on tap', async () => {
    const navigation = createMockNavigation();
    const target = MOCK_PRODUCTS[1];

    await renderWithProviders(
      <>
        <RecordSaleScreen
          navigation={navigation}
          route={{ params: { initialProduct: target } }}
        />
        <StockHistoryScreen
          navigation={navigation}
          route={{ params: { productId: target.id, product: target } }}
        />
      </>
    );

    await fireEvent.press(screen.getByText('Save Only'));
    const inv = `LUM-${new Date().getFullYear()}-0001`;

    // Sale entry appears in Stock History with direct invoice shortcut
    expect(screen.getByText(`Sale ${inv}`)).toBeTruthy();
    await fireEvent.press(screen.getByText(new RegExp(`View invoice ${inv}`)));

    // Shared SaleDetailModal opens with PDF reshare action
    expect(screen.getByText('Share Invoice PDF')).toBeTruthy();
  });
});

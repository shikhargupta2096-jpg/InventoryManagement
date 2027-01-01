import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import SalesHistoryScreen from '../src/screens/SalesHistoryScreen';
import RecordSaleScreen from '../src/screens/RecordSaleScreen';
import { MOCK_PRODUCTS } from '../src/utils/constants';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('SalesHistoryScreen UI', () => {
  test('renders empty state when no sales recorded yet', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<SalesHistoryScreen navigation={navigation} />);

    expect(screen.getByText('No sales yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Record Sale'));
    expect(navigation.navigate).toHaveBeenCalledWith('RecordSale');
  });

  test('shows recorded sale, toggles payment status, and voids restoring stock', async () => {
    const alertSpy = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_t, _m, buttons) => {
        const destructive = buttons?.find((b) => b.style === 'destructive');
        if (destructive?.onPress) destructive.onPress();
      });

    const navigation = createMockNavigation();
    await renderWithProviders(
      <>
        <RecordSaleScreen
          navigation={navigation}
          route={{ params: { initialProduct: MOCK_PRODUCTS[1] } }}
        />
        <SalesHistoryScreen navigation={navigation} />
      </>
    );

    await fireEvent.press(screen.getByText('Save Only'));
    const inv = `LUM-${new Date().getFullYear()}-0001`;

    // Sale row appears inside SalesHistoryScreen (anchored so it doesn't match the toast)
    const saleRowMeta = new RegExp(`^${inv} · .*unit`);
    expect(screen.getByText(saleRowMeta)).toBeTruthy();
    await fireEvent.press(screen.getByText(saleRowMeta));

    await fireEvent.press(screen.getByText('Mark Pending'));
    expect(screen.getByText('Mark Paid')).toBeTruthy();

    await fireEvent.press(screen.getByText('Void Sale'));
    expect(alertSpy).toHaveBeenCalledWith(
      `Void ${inv}?`,
      expect.any(String),
      expect.any(Array)
    );
    expect(screen.getByText(/· Voided/)).toBeTruthy();

    alertSpy.mockRestore();
  });

  test('filters sales via search input and toggles All Time mode', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <>
        <RecordSaleScreen
          navigation={navigation}
          route={{ params: { initialProduct: MOCK_PRODUCTS[1] } }}
        />
        <SalesHistoryScreen navigation={navigation} />
      </>
    );

    await fireEvent.press(screen.getByText('Save Only'));
    const searchInput = screen.getByPlaceholderText(
      'Search customer, phone, invoice #, SKU...'
    );
    await fireEvent.changeText(searchInput, 'NO-MATCH-999');
    expect(screen.getByText('No matching bills')).toBeTruthy();

    await fireEvent.press(screen.getByText('Show All Time'));
    expect(screen.getByText('ALL TIME')).toBeTruthy();
    expect(
      screen.getByText(new RegExp(`^LUM-${new Date().getFullYear()}-0001 · .*unit`))
    ).toBeTruthy();
  });
});

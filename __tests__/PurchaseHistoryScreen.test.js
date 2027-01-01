import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import PurchaseHistoryScreen from '../src/screens/PurchaseHistoryScreen';
import RecordPurchaseScreen from '../src/screens/RecordPurchaseScreen';
import { MOCK_PRODUCTS } from '../src/utils/constants';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('PurchaseHistoryScreen UI', () => {
  test('renders empty state and navigates to RecordPurchase', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<PurchaseHistoryScreen navigation={navigation} />);

    expect(screen.getByText('No purchases yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Record Purchase'));
    expect(navigation.navigate).toHaveBeenCalledWith('RecordPurchase');
  });

  test('records a purchase, filters via search & All Time, toggles payment, and voids', async () => {
    const alertSpy = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_t, _m, buttons) => {
        const destructive = buttons?.find((b) => b.style === 'destructive');
        if (destructive?.onPress) destructive.onPress();
      });

    const navigation = createMockNavigation();
    const purNum = `PUR-${new Date().getFullYear()}-0001`;
    await renderWithProviders(
      <>
        <RecordPurchaseScreen
          navigation={navigation}
          route={{ params: { initialProduct: MOCK_PRODUCTS[1] } }}
        />
        <PurchaseHistoryScreen navigation={navigation} />
      </>
    );

    await fireEvent.changeText(
      screen.getByPlaceholderText('Distributor or factory name'),
      'Aurora Lights Pvt Ltd'
    );
    await fireEvent.press(screen.getByText('Save Purchase Bill'));

    // Purchase row appears with ITC info
    expect(screen.getByText('Aurora Lights Pvt Ltd')).toBeTruthy();
    expect(screen.getByText(new RegExp(`${purNum}.*unit`))).toBeTruthy();

    // Search miss -> Show All Time reset
    const search = screen.getByPlaceholderText(
      'Search supplier, bill #, GSTIN, SKU...'
    );
    await fireEvent.changeText(search, 'NON-EXISTENT-999');
    expect(screen.getByText('No matching bills')).toBeTruthy();
    await fireEvent.press(screen.getByText('Show All Time'));
    expect(screen.getByText('ALL TIME')).toBeTruthy();

    // Open detail modal -> Mark Pending -> Void Purchase
    await fireEvent.press(screen.getByText('Aurora Lights Pvt Ltd'));
    await fireEvent.press(screen.getByText('Mark Pending'));
    expect(screen.getByText('Mark Paid')).toBeTruthy();

    await fireEvent.press(screen.getByText('Void Purchase'));
    expect(alertSpy).toHaveBeenCalledWith(
      `Void ${purNum}?`,
      expect.any(String),
      expect.any(Array)
    );
    expect(screen.getByText(/· Voided/)).toBeTruthy();

    alertSpy.mockRestore();
  }, 15000);
});

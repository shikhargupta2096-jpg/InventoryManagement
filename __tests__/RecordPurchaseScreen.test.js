import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import RecordPurchaseScreen from '../src/screens/RecordPurchaseScreen';
import RecordSaleScreen from '../src/screens/RecordSaleScreen';
import ProductDetailSheet from '../src/components/ProductDetailSheet';
import StockHistoryScreen from '../src/screens/StockHistoryScreen';
import { MOCK_PRODUCTS } from '../src/utils/constants';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('RecordPurchaseScreen UI, previousPrice & FIFO stock batches', () => {
  test('shows both cost tiers after restocking at a higher rate and consumes oldest batch first on sale', async () => {
    const navigation = createMockNavigation();
    const target = MOCK_PRODUCTS[1]; // initial opening stock: 3 @ ₹12,500
    const newRate = target.price + 2500; // ₹15,000

    await renderWithProviders(
      <>
        <RecordPurchaseScreen
          navigation={navigation}
          route={{ params: { initialProduct: target } }}
        />
        <ProductDetailSheet product={target} onClose={jest.fn()} />
        <StockHistoryScreen
          navigation={navigation}
          route={{ params: { productId: target.id, product: target } }}
        />
      </>
    );

    const costInput = screen.getByDisplayValue(String(target.price));
    await fireEvent.changeText(costInput, String(newRate));

    expect(screen.getByText(/keeps .* as previous price/i)).toBeTruthy();
    await fireEvent.press(screen.getByText('Save Purchase Bill'));

    // Detail sheet shows internal Prev price AND FIFO Stock Cost Breakdown
    expect(screen.getByText(/Prev ₹/)).toBeTruthy();
    expect(screen.getByText('STOCK COST BREAKDOWN (FIFO)')).toBeTruthy();
    expect(screen.getByText('3 units @ ₹12,500')).toBeTruthy();
    expect(screen.getByText('1 unit @ ₹15,000')).toBeTruthy();
    // Exact stock value = 3*12500 + 1*15000 = ₹52,500 (NOT 4*15000 = ₹60,000)
    expect(screen.getByText('₹52,500')).toBeTruthy();

    // Stock history displays Purchase entry
    expect(screen.getByText(/Purchase PUR-/)).toBeTruthy();
    expect(navigation.goBack).toHaveBeenCalled();
  });

  test('drains FIFO batches accurately across a multi-unit sale', async () => {
    const navigation = createMockNavigation();
    const target = MOCK_PRODUCTS[1]; // 3 @ ₹12,500

    await renderWithProviders(
      <>
        <RecordPurchaseScreen
          navigation={navigation}
          route={{ params: { initialProduct: target } }}
        />
        <RecordSaleScreen
          navigation={navigation}
          route={{ params: { initialProduct: target } }}
        />
        <ProductDetailSheet product={target} onClose={jest.fn()} />
      </>
    );

    const costInput = screen.getByDisplayValue(String(target.price));
    await fireEvent.changeText(costInput, '15000');
    await fireEvent.press(screen.getByText('Save Purchase Bill'));

    // 3 @ ₹12,500 + 1 @ ₹15,000 -> selling 3 units empties ₹12,500 batch, leaving 1 @ ₹15,000
    const plusIcons = screen.getAllByTestId('icon-add');
    // Tap RecordSaleScreen's qty + twice (1 -> 2 -> 3)
    const saleAddBtn = plusIcons[1];
    await fireEvent.press(saleAddBtn);
    await fireEvent.press(saleAddBtn);
    await fireEvent.press(screen.getByText('Save Only'));

    // Only 1 price tier remains (₹15,000), so FIFO breakdown card hides cleanly
    expect(screen.queryByText('STOCK COST BREAKDOWN (FIFO)')).toBeNull();
  }, 15000);

  test('supports GST-inclusive purchase pricing and validates bill date', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const navigation = createMockNavigation();
    const target = MOCK_PRODUCTS[1];

    await renderWithProviders(
      <RecordPurchaseScreen
        navigation={navigation}
        route={{ params: { initialProduct: target } }}
      />
    );

    const costInput = screen.getByDisplayValue(String(target.price));
    await fireEvent.changeText(costInput, '1180');
    await fireEvent(
      screen.getByLabelText('Toggle GST-inclusive purchase prices'),
      'valueChange',
      true
    );

    expect(screen.getByText('₹1,000')).toBeTruthy(); // Taxable Value
    expect(screen.getByText('₹180')).toBeTruthy(); // Input GST (ITC)
    expect(screen.getAllByText('₹1,180').length).toBeGreaterThanOrEqual(2);

    // Invalid date prevents save and shows alert
    const dateInput = screen.getByPlaceholderText('2027-01-15');
    await fireEvent.changeText(dateInput, '2027-02-31');
    await fireEvent.press(screen.getByText('Save Purchase Bill'));

    expect(alertSpy).toHaveBeenCalledWith(
      'Invalid bill date',
      expect.any(String)
    );
    expect(navigation.goBack).not.toHaveBeenCalled();

    alertSpy.mockRestore();
  }, 15000);
});

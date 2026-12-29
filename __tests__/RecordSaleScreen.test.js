import React from 'react';
import { Alert } from 'react-native';
import * as Print from 'expo-print';
import { fireEvent, screen } from '@testing-library/react-native';
import RecordSaleScreen from '../src/screens/RecordSaleScreen';
import { MOCK_PRODUCTS } from '../src/utils/constants';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('RecordSaleScreen UI', () => {
  let alertSpy;

  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  test('pre-fills initial product at +70% markup, applies discount and GST, and saves', async () => {
    const navigation = createMockNavigation();
    // Halo Chandelier: cost 12500 -> +70% markup = 21250
    await renderWithProviders(
      <RecordSaleScreen
        navigation={navigation}
        route={{ params: { initialProduct: MOCK_PRODUCTS[1] } }}
      />
    );

    expect(screen.getByText('BILL ITEMS (1)')).toBeTruthy();
    expect(screen.getByText('Halo Linear LED Chandelier')).toBeTruthy();
    expect(screen.getByDisplayValue('21250')).toBeTruthy();
    expect(screen.getByText('Internal est. profit')).toBeTruthy();
    expect(screen.getByText('₹8,750')).toBeTruthy(); // 21250 - 12500

    // Apply ₹1,250 flat discount -> taxable ₹20,000
    await fireEvent.changeText(
      screen.getByLabelText('Discount value'),
      '1250'
    );
    expect(screen.getByText('₹20,000')).toBeTruthy();

    // Toggle GST on (default 18% CGST 9% + SGST 9% -> ₹23,600)
    await fireEvent(
      screen.getByLabelText('Toggle GST billing'),
      'valueChange',
      true
    );
    expect(screen.getByText('CGST (9%)')).toBeTruthy();
    expect(screen.getByText('SGST (9%)')).toBeTruthy();
    expect(screen.getByText('₹23,600')).toBeTruthy();

    await fireEvent.press(screen.getByText('Save & Share PDF'));
    expect(Print.printToFileAsync).toHaveBeenCalledTimes(1);
    const html = Print.printToFileAsync.mock.calls[0][0].html;
    expect(html).toContain('TAX INVOICE');
    expect(html).toContain('₹23,600');
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  test('warns on backorder when selling above current stock', async () => {
    const navigation = createMockNavigation();
    // Recessed Downlight has stock 0
    await renderWithProviders(
      <RecordSaleScreen
        navigation={navigation}
        route={{ params: { initialProduct: MOCK_PRODUCTS[3] } }}
      />
    );

    await fireEvent.press(screen.getByText('Save Only'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Backorder confirmation',
      expect.stringContaining('Recessed Trimless Downlight'),
      expect.any(Array)
    );
    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});

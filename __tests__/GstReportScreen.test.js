import React from 'react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { fireEvent, screen } from '@testing-library/react-native';
import GstReportScreen from '../src/screens/GstReportScreen';
import RecordSaleScreen from '../src/screens/RecordSaleScreen';
import RecordPurchaseScreen from '../src/screens/RecordPurchaseScreen';
import { MOCK_PRODUCTS } from '../src/utils/constants';
import { getFyQuarter, shiftQuarter } from '../src/utils/gstReport';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('GstReportScreen UI', () => {
  test('renders current Indian FY quarter with live sales & purchase totals and switches tabs', async () => {
    const navigation = createMockNavigation();
    const target = MOCK_PRODUCTS[1];
    const q = getFyQuarter(new Date());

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
        <GstReportScreen navigation={navigation} />
      </>
    );

    await fireEvent.press(screen.getByText('Save Purchase Bill'));
    await fireEvent.press(screen.getByText('Save Only'));

    expect(screen.getByText(q.label)).toBeTruthy();
    expect(screen.getByText('Share Quarterly GST PDF')).toBeTruthy();
    expect(screen.getByText('OUTWARD SUPPLIES (B2B / B2C)')).toBeTruthy();

    // Toggle Non-GST sales into sold quantity
    const toggle = screen.getByLabelText('Include Non-GST sales in totals');
    await fireEvent(toggle, 'valueChange', true);
    expect(screen.getByText('1 units sold')).toBeTruthy();

    // Check Items, Sales, and Purchases tabs
    await fireEvent.press(screen.getByText('Items'));
    expect(screen.getByText('Sold 1')).toBeTruthy();
    expect(screen.getByText('Bought 1')).toBeTruthy();

    await fireEvent.press(screen.getByText('Sales'));
    expect(
      screen.getByText(new RegExp(`^LUM-${new Date().getFullYear()}-0001`))
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Purchases'));
    expect(
      screen.getByText(new RegExp(`^PUR-${new Date().getFullYear()}-0001`))
    ).toBeTruthy();
  }, 15000);

  test('navigates between Indian FY quarters and triggers PDF & CSV exports', async () => {
    const navigation = createMockNavigation();
    const currentQ = getFyQuarter(new Date());
    const prevQ = shiftQuarter(currentQ, -1);

    await renderWithProviders(<GstReportScreen navigation={navigation} />);

    expect(screen.getByText(currentQ.label)).toBeTruthy();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Previous quarter' })
    );
    expect(screen.getByText(prevQ.label)).toBeTruthy();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Next quarter' })
    );
    expect(screen.getByText(currentQ.label)).toBeTruthy();

    // Export Summary PDF
    await fireEvent.press(screen.getByText('Share Quarterly GST PDF'));
    expect(Print.printToFileAsync).toHaveBeenCalledTimes(1);
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining('.pdf'),
      expect.objectContaining({ mimeType: 'application/pdf' })
    );

    // Export all 3 CSV files
    await fireEvent.press(screen.getByText('Items CSV'));
    await fireEvent.press(screen.getByText('Sales CSV'));
    await fireEvent.press(screen.getByText('Purchases CSV'));
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining('-Items.csv'),
      expect.objectContaining({ mimeType: 'text/csv' })
    );
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining('-Sales.csv'),
      expect.objectContaining({ mimeType: 'text/csv' })
    );
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining('-Purchases.csv'),
      expect.objectContaining({ mimeType: 'text/csv' })
    );
  }, 15000);
});

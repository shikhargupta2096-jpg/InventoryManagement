import React from 'react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen } from '@testing-library/react-native';
import ShareCatalogScreen from '../src/screens/ShareCatalogScreen';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('ShareCatalogScreen UI', () => {
  test('excludes out-of-stock items by default and filters by multi-category', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <ShareCatalogScreen navigation={navigation} route={{ params: {} }} />
    );

    // 8 mock products total; 2 are out-of-stock -> 6 eligible by default
    expect(screen.getByText('FIXTURES (6/6)')).toBeTruthy();
    expect(screen.queryByText('Recessed Trimless Downlight')).toBeNull();
    expect(screen.queryByText('Smart Dimmer Driver 120W')).toBeNull();

    // Filter to Chandelier only (1 item)
    await fireEvent.press(screen.getByText('Chandelier'));
    expect(screen.getByText('FIXTURES (1/1)')).toBeTruthy();
    expect(screen.getByText('Halo Linear LED Chandelier')).toBeTruthy();

    // Multi-select: add Wall Sconce (2 items)
    await fireEvent.press(screen.getByText('Wall Sconce'));
    expect(screen.getByText('FIXTURES (2/2)')).toBeTruthy();

    // Tap All to reset category filter (back to 6)
    await fireEvent.press(screen.getByText('All'));
    expect(screen.getByText('FIXTURES (6/6)')).toBeTruthy();
  });

  test('includes out-of-stock items when toggled on and respects Show Prices toggle', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <ShareCatalogScreen navigation={navigation} route={{ params: {} }} />
    );

    await fireEvent(
      screen.getByLabelText('Include out-of-stock items in PDF'),
      'valueChange',
      true
    );
    expect(screen.getByText('FIXTURES (8/8)')).toBeTruthy();
    expect(screen.getByText('Recessed Trimless Downlight')).toBeTruthy();
    expect(screen.getByText('₹1,445')).toBeTruthy(); // 850 * 1.7

    // Toggle Show Prices off -> hides prices on rows & PDF
    await fireEvent(
      screen.getByLabelText('Show prices in PDF'),
      'valueChange',
      false
    );
    expect(screen.queryByText('₹1,445')).toBeNull();

    await fireEvent.press(screen.getByText('Generate & Share PDF (8 items)'));
    const html = Print.printToFileAsync.mock.calls[0][0].html;
    expect(html).toContain('Recessed Trimless Downlight');
    expect(html).not.toContain('<div class="price-row">');
    expect(html).toContain('LUMINA The Designer Light Store');
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
  });

  test('supports per-PDF markup override without overwriting Settings', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <ShareCatalogScreen
        navigation={navigation}
        route={{ params: { initialCategory: 'Chandelier' } }}
      />
    );

    expect(screen.getByText('FIXTURES (1/1)')).toBeTruthy();
    const markupInput = screen.getByLabelText('PDF quote markup override');
    await fireEvent.changeText(markupInput, '50');

    expect(screen.getByText('Override active (Settings stays 70%)')).toBeTruthy();
    expect(AsyncStorage.setItem).not.toHaveBeenCalledWith(
      '@lighting_inventory_quote_markup',
      '50'
    );

    await fireEvent.press(screen.getByText('Generate & Share PDF (1 item)'));
    const html = Print.printToFileAsync.mock.calls[0][0].html;
    expect(html).toContain('₹18,750'); // 12500 * 1.5
  });

  test('allows unchecking individual fixtures and disables export when 0 selected', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <ShareCatalogScreen
        navigation={navigation}
        route={{ params: { initialCategory: 'Chandelier' } }}
      />
    );

    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'Include Halo Linear LED Chandelier' })
    );
    expect(screen.getByText('FIXTURES (0/1)')).toBeTruthy();
    expect(screen.getByText('Select at least 1 fixture')).toBeTruthy();
  });
});

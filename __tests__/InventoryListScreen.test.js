import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import InventoryListScreen from '../src/screens/InventoryListScreen';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('InventoryListScreen UI', () => {
  test('renders catalog, filters by search, and clears empty results', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <InventoryListScreen navigation={navigation} route={{ params: {} }} />
    );

    expect(screen.getByText('8 products')).toBeTruthy();
    expect(screen.getByText('Vintage Edison Bulb ST64')).toBeTruthy();

    const searchInput = screen.getByPlaceholderText(
      'Search name, SKU, finish, 3000K...'
    );
    await fireEvent.changeText(searchInput, '3000K');
    expect(screen.getByText('2 products')).toBeTruthy();
    expect(screen.getByText('Halo Linear LED Chandelier')).toBeTruthy();
    expect(screen.getByText('COB Flexible LED Strip (5m)')).toBeTruthy();

    // Unmatched search shows EmptyState with Clear filters
    await fireEvent.changeText(searchInput, 'nonexistent-fixture');
    expect(screen.getByText('No matching products')).toBeTruthy();
    await fireEvent.press(screen.getByText('Clear filters'));
    expect(screen.getByText('8 products')).toBeTruthy();
  });

  test('filters by stock status and category chip', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <InventoryListScreen navigation={navigation} route={{ params: {} }} />
    );

    await fireEvent.press(screen.getAllByText('Out')[0]);
    expect(screen.getByText('2 products')).toBeTruthy();
    expect(screen.getByText('Recessed Trimless Downlight')).toBeTruthy();
    expect(screen.getByText('Smart Dimmer Driver 120W')).toBeTruthy();

    await fireEvent.press(screen.getByText('Low Stock'));
    expect(screen.getByText('2 products')).toBeTruthy();
    expect(screen.getByText('Halo Linear LED Chandelier')).toBeTruthy();

    await fireEvent.press(screen.getByText('Bulb'));
    expect(screen.getByText('1 product')).toBeTruthy();
    expect(screen.getByText('Vintage Edison Bulb ST64')).toBeTruthy();
  });

  test('cycles sort modes and toggles List <-> Grid view', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <InventoryListScreen navigation={navigation} route={{ params: {} }} />
    );

    expect(screen.getByText('A–Z')).toBeTruthy();
    await fireEvent.press(screen.getByText('A–Z'));
    expect(screen.getByText('Stock ↑')).toBeTruthy();
    await fireEvent.press(screen.getByText('Stock ↑'));
    expect(screen.getByText('Value ↓')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Switch to grid view'));
    expect(screen.getByLabelText('Switch to list view')).toBeTruthy();
    expect(screen.getByText('Vintage Edison Bulb ST64')).toBeTruthy();
  });

  test('respects initialCategory route param and opens ShareCatalog modal', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <InventoryListScreen
        navigation={navigation}
        route={{ params: { initialCategory: 'Fixture', filterNonce: 1 } }}
      />
    );

    expect(screen.getByText('3 products')).toBeTruthy();
    expect(screen.getByText('Nordic Opal Pendant Fixture')).toBeTruthy();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Share catalog PDF' })
    );
    expect(navigation.navigate).toHaveBeenCalledWith('ShareCatalog', {
      initialCategory: 'Fixture',
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Open settings' }));
    expect(navigation.navigate).toHaveBeenCalledWith('Settings');
  });
});

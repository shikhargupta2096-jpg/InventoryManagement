import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import AlertsScreen from '../src/screens/AlertsScreen';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('AlertsScreen UI', () => {
  test('shows Out + Low alerts and switches segmented filters', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <AlertsScreen navigation={navigation} route={{ params: {} }} />
    );

    // Total alerts across MOCK_PRODUCTS = 2 out + 2 low = 4
    expect(screen.getByText('Alerts')).toBeTruthy();
    expect(screen.getByText('Recessed Trimless Downlight')).toBeTruthy();
    expect(screen.getByText('Smart Dimmer Driver 120W')).toBeTruthy();
    expect(screen.getByText('Halo Linear LED Chandelier')).toBeTruthy();
    expect(screen.getByText('COB Flexible LED Strip (5m)')).toBeTruthy();

    await fireEvent.press(screen.getAllByText('Out')[0]);
    expect(screen.getByText('Recessed Trimless Downlight')).toBeTruthy();
    expect(screen.queryByText('Halo Linear LED Chandelier')).toBeNull();

    await fireEvent.press(screen.getAllByText('Low')[0]);
    expect(screen.getByText('Halo Linear LED Chandelier')).toBeTruthy();
    expect(screen.queryByText('Recessed Trimless Downlight')).toBeNull();
  });

  test('respects initialFilter route param', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <AlertsScreen
        navigation={navigation}
        route={{ params: { initialFilter: 'low' } }}
      />
    );

    expect(screen.getByText('Halo Linear LED Chandelier')).toBeTruthy();
    expect(screen.queryByText('Smart Dimmer Driver 120W')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Open settings' }));
    expect(navigation.navigate).toHaveBeenCalledWith('Settings');
  });
});

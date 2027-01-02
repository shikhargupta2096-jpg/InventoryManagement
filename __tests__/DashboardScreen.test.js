import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import DashboardScreen from '../src/screens/DashboardScreen';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('DashboardScreen UI', () => {
  test('renders overview KPIs, Needs Attention preview, and Offline pill when disconnected', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<DashboardScreen navigation={navigation} />);

    expect(screen.getByText('Overview')).toBeTruthy();
    expect(screen.getByText('TOTAL INVENTORY VALUE')).toBeTruthy();
    expect(screen.getByText('Offline')).toBeTruthy();
    expect(screen.queryByText('Demo')).toBeNull();
    expect(screen.getByText('Needs Attention')).toBeTruthy();
    expect(screen.getByText('See all (4)')).toBeTruthy();
    expect(screen.getByText('By Category')).toBeTruthy();
  });

  test('header search button jumps to Catalog with focusSearchNonce', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<DashboardScreen navigation={navigation} />);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Search catalog' })
    );

    expect(navigation.navigate).toHaveBeenCalledWith(
      'Catalog',
      expect.objectContaining({
        focusSearchNonce: expect.any(Number),
      })
    );
  });

  test('navigates to Settings, Alerts, and filtered Catalog from dashboard tiles', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<DashboardScreen navigation={navigation} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Open settings' }));
    expect(navigation.navigate).toHaveBeenCalledWith('Settings');

    await fireEvent.press(screen.getByText('Low Stock'));
    expect(navigation.navigate).toHaveBeenCalledWith('Alerts', {
      initialFilter: 'low',
    });

    await fireEvent.press(screen.getByText('Out of Stock'));
    expect(navigation.navigate).toHaveBeenCalledWith('Alerts', {
      initialFilter: 'out',
    });

    await fireEvent.press(screen.getByText('See all (4)'));
    expect(navigation.navigate).toHaveBeenCalledWith('Alerts', {
      initialFilter: 'all',
    });

    await fireEvent.press(screen.getByText('Wall Sconce'));
    expect(navigation.navigate).toHaveBeenCalledWith(
      'Catalog',
      expect.objectContaining({
        initialCategory: 'Wall Sconce',
        filterNonce: expect.any(Number),
      })
    );
  });

  test('cycles theme mode Light -> Dark -> Auto -> Light', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<DashboardScreen navigation={navigation} />);

    const lightBtn = screen.getByRole('button', {
      name: 'Theme mode: Light. Tap to switch.',
    });
    await fireEvent.press(lightBtn);

    const darkBtn = screen.getByRole('button', {
      name: 'Theme mode: Dark. Tap to switch.',
    });
    await fireEvent.press(darkBtn);

    expect(screen.getByText('Auto')).toBeTruthy();
    const autoBtn = screen.getByRole('button', {
      name: 'Theme mode: Auto. Tap to switch.',
    });
    await fireEvent.press(autoBtn);

    expect(
      screen.getByRole('button', { name: 'Theme mode: Light. Tap to switch.' })
    ).toBeTruthy();
  });
});

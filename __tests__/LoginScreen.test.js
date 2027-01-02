import React from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen } from '@testing-library/react-native';
import LoginScreen from '../src/screens/LoginScreen';
import { useTheme } from '../src/context/ThemeContext';
import { Text } from 'react-native';
import { renderWithProviders } from './test-utils';

function ThemeProbe() {
  const { mode, isDark } = useTheme();
  return <Text testID="theme-probe">{`${mode}:${isDark ? 'dark' : 'light'}`}</Text>;
}

describe('LoginScreen UI & First-launch Light Theme', () => {
  test('renders Option I Vertical Light Beam layout and handles Google / Demo actions', async () => {
    await renderWithProviders(<LoginScreen />, { waitForDemo: false });

    expect(screen.getByText('LUMINA')).toBeTruthy();
    expect(screen.getByText('The Designer Light Store')).toBeTruthy();
    expect(screen.getByText('CONTINUE WITH GOOGLE')).toBeTruthy();
    expect(screen.getByText('DEMO SHOWROOM')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Continue with Google' })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Continue in Demo Mode' })
    ).toBeTruthy();

    // When Supabase env vars are absent, pressing Google shows a helpful inline notice
    await fireEvent.press(
      screen.getByRole('button', { name: 'Continue with Google' })
    );
    expect(
      screen.getByText('Supabase is not configured yet. Add keys to .env.')
    ).toBeTruthy();
  });

  test('defaults to light theme on first launch even when device scheme is dark', async () => {
    const schemeSpy = jest
      .spyOn(Appearance, 'getColorScheme')
      .mockReturnValue('dark');

    try {
      await renderWithProviders(<ThemeProbe />, { waitForDemo: false });
      expect(screen.getByTestId('theme-probe').props.children).toBe(
        'light:light'
      );
    } finally {
      schemeSpy.mockRestore();
    }
  });

  test('honors saved user theme preference on subsequent launches', async () => {
    AsyncStorage.__seed({
      '@lighting_inventory_theme_mode': 'dark',
    });

    await renderWithProviders(<ThemeProbe />, { waitForDemo: false });
    expect(screen.getByTestId('theme-probe').props.children).toBe('dark:dark');
  });
});

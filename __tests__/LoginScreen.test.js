import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import LoginScreen from '../src/screens/LoginScreen';
import { renderWithProviders } from './test-utils';

describe('LoginScreen UI', () => {
  test('renders LUMINA branding, Google sign-in button, and Demo Mode option', async () => {
    await renderWithProviders(<LoginScreen />, { waitForDemo: false });

    expect(screen.getByText('LUMINA The Designer Light Store')).toBeTruthy();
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
});

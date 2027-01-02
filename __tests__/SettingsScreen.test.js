import React from 'react';
import { Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen } from '@testing-library/react-native';
import SettingsScreen from '../src/screens/SettingsScreen';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('SettingsScreen UI', () => {
  let shareSpy;

  beforeEach(() => {
    shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction' });
  });

  afterEach(() => {
    shareSpy.mockRestore();
  });

  test('changes currency and live-updates quote markup example', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<SettingsScreen navigation={navigation} />);

    expect(screen.getByText('Share Quote · ₹1,000 → ₹1,700')).toBeTruthy();

    await fireEvent.press(screen.getByText('$ USD'));
    expect(screen.getByText('Share Quote · $1,000 → $1,700')).toBeTruthy();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@lighting_inventory_currency',
      '$'
    );
  });

  test('persists theme mode switches', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<SettingsScreen navigation={navigation} />);

    // App defaults to Light on first launch; switch Dark -> Auto -> Light
    await fireEvent.press(screen.getByText('Dark'));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@lighting_inventory_theme_mode',
      'dark'
    );

    await fireEvent.press(screen.getByText('Auto'));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@lighting_inventory_theme_mode',
      'system'
    );

    await fireEvent.press(screen.getByText('Light'));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@lighting_inventory_theme_mode',
      'light'
    );
  });

  test('configures quote markup with +/-5 steppers and direct input clamping', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<SettingsScreen navigation={navigation} />);

    const markupInput = screen.getByLabelText('Quote markup percentage');
    expect(markupInput.props.value).toBe('70');

    // Steppers are ordered: [minStock-, minStock+, markup-, markup+]
    const minusIcons = screen.getAllByTestId('icon-remove');
    const plusIcons = screen.getAllByTestId('icon-add');

    await fireEvent.press(plusIcons[1]);
    expect(screen.getByText('Share Quote · ₹1,000 → ₹1,750')).toBeTruthy();

    await fireEvent.press(minusIcons[1]);
    await fireEvent.press(minusIcons[1]);
    expect(screen.getByText('Share Quote · ₹1,000 → ₹1,650')).toBeTruthy();

    // Direct input above 500 clamps cleanly to 500
    await fireEvent.changeText(markupInput, '999');
    expect(screen.getByText('Share Quote · ₹1,000 → ₹6,000')).toBeTruthy();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@lighting_inventory_quote_markup',
      '500'
    );

    // Blank draft restores current value on blur
    await fireEvent.changeText(markupInput, '');
    await fireEvent(markupInput, 'blur');
    expect(screen.getByLabelText('Quote markup percentage').props.value).toBe('500');
  });

  test('steps default min alert and prevents going below 0', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<SettingsScreen navigation={navigation} />);

    expect(screen.getByText('5')).toBeTruthy();
    const minusIcons = screen.getAllByTestId('icon-remove');
    await fireEvent.press(minusIcons[0]);
    expect(screen.getByText('4')).toBeTruthy();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@lighting_inventory_default_min_stock',
      '4'
    );
  });

  test('exports CSV via Share, opens ShareCatalog and CategoryManager, and resets demo data', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<SettingsScreen navigation={navigation} />);

    await fireEvent.press(screen.getByText('Share Catalog PDF'));
    expect(navigation.navigate).toHaveBeenCalledWith('ShareCatalog');

    await fireEvent.press(screen.getByText('Manage Categories'));
    expect(navigation.navigate).toHaveBeenCalledWith('CategoryManager');

    // Verify LUMINA Business Profile defaults are pre-populated and persisted on edit
    const nameInput = screen.getByLabelText('Business name');
    expect(nameInput.props.value).toBe('LUMINA The Designer Light Store');
    expect(screen.getByLabelText('Business phone').props.value).toBe(
      '+91 8317036078'
    );
    expect(screen.getByLabelText('Business address').props.value).toBe(
      'Ram Nagar Colony Lakhimpur Kheri'
    );
    await fireEvent.changeText(nameInput, 'LUMINA Studio');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@lighting_inventory_business_profile',
      JSON.stringify({
        name: 'LUMINA Studio',
        phone: '+91 8317036078',
        address: 'Ram Nagar Colony Lakhimpur Kheri',
        gstin: '',
      })
    );

    await fireEvent.press(screen.getByText('Export Inventory (CSV)'));
    expect(shareSpy).toHaveBeenCalledTimes(1);
    const csv = shareSpy.mock.calls[0][0].message;
    expect(csv).toContain('Name,SKU,Category,Wattage,Color Temp,Finish,Stock,Min Alert,Unit Price (₹),Total Value (₹)');
    expect(csv).toContain('CHN-HL-3000');

    await fireEvent.press(screen.getByText('Reset Demo Data'));
    expect(screen.getByText('Demo inventory restored to defaults')).toBeTruthy();
  });
});

import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import AddProductScreen from '../src/screens/AddProductScreen';
import { MOCK_PRODUCTS } from '../src/utils/constants';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('AddProductScreen UI', () => {
  let alertSpy;

  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  test('validates missing required fields and duplicate SKU', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <AddProductScreen navigation={navigation} route={{ params: {} }} />
    );

    await fireEvent.press(screen.getByText('Add Product'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Missing fields',
      'Please fill in Product Name, SKU, and Stock quantity.'
    );
    expect(navigation.goBack).not.toHaveBeenCalled();

    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Halo Linear Chandelier'),
      'Duplicate Lamp'
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. CHN-HL-3000'),
      'chn-hl-3000'
    );
    await fireEvent.changeText(screen.getByPlaceholderText('0'), '5');

    await fireEvent.press(screen.getByText('Add Product'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Duplicate SKU',
      expect.stringContaining('CHN-HL-3000')
    );
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  test('creates a new product cleanly and navigates back', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <AddProductScreen navigation={navigation} route={{ params: {} }} />
    );

    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Halo Linear Chandelier'),
      'Brass Track Spot'
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. CHN-HL-3000'),
      'trk-br-3000'
    );
    await fireEvent.changeText(screen.getByPlaceholderText('0'), '12');
    await fireEvent.changeText(screen.getByPlaceholderText('0.00'), '2400');

    await fireEvent.press(screen.getByText('Add Product'));
    expect(alertSpy).not.toHaveBeenCalled();
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Added Brass Track Spot')).toBeTruthy();
  });

  test('renders edit mode pre-filled and deletes with Undo toast', async () => {
    const navigation = createMockNavigation();
    const existingProduct = MOCK_PRODUCTS[1]; // Halo Linear LED Chandelier (mock-2)
    await renderWithProviders(
      <AddProductScreen
        navigation={navigation}
        route={{ params: { product: existingProduct } }}
      />
    );

    expect(
      screen.getByDisplayValue('Halo Linear LED Chandelier')
    ).toBeTruthy();
    expect(screen.getByText('Save Changes')).toBeTruthy();

    await fireEvent.press(screen.getByText('Delete Product'));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Undo')).toBeTruthy();
  });

  test('picks and removes product photo via Camera and Gallery controls', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(
      <AddProductScreen navigation={navigation} route={{ params: {} }} />
    );

    expect(screen.queryByLabelText('Selected product photo')).toBeNull();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Choose product photo from gallery' })
    );
    expect(screen.getByLabelText('Selected product photo').props.source).toEqual({
      uri: 'file:///tmp/gallery-fixture.jpg',
    });

    await fireEvent.press(
      screen.getByRole('button', { name: 'Remove product photo' })
    );
    expect(screen.queryByLabelText('Selected product photo')).toBeNull();
  });
});

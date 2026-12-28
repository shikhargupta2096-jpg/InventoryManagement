import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import ProductCard from '../src/components/ProductCard';
import {
  renderWithProviders,
  SAMPLE_PRODUCT_HEALTHY,
  SAMPLE_PRODUCT_LOW,
  SAMPLE_PRODUCT_OUT,
} from './test-utils';

describe('ProductCard UI', () => {
  test('renders healthy product cleanly without Low/Out label', async () => {
    const onPress = jest.fn();
    const onAdjustStock = jest.fn();
    const onPressStock = jest.fn();

    await renderWithProviders(
      <ProductCard
        item={SAMPLE_PRODUCT_HEALTHY}
        onPress={onPress}
        onAdjustStock={onAdjustStock}
        onPressStock={onPressStock}
      />
    );

    expect(screen.getByText('Nordic Opal Pendant Fixture')).toBeTruthy();
    expect(screen.getByText('₹1,000')).toBeTruthy();
    expect(screen.getByText('FIX-NP-2700')).toBeTruthy();
    expect(screen.getByText('Antique Gold')).toBeTruthy();
    expect(screen.getByText('18W')).toBeTruthy();
    expect(screen.getByText('2700K')).toBeTruthy();
    expect(screen.getByText('min 8')).toBeTruthy();
    expect(screen.queryByText('Low')).toBeNull();
    expect(screen.queryByText('Out')).toBeNull();

    await fireEvent.press(screen.getByText('Nordic Opal Pendant Fixture'));
    expect(onPress).toHaveBeenCalledWith(SAMPLE_PRODUCT_HEALTHY);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Stock 20. Tap to bulk adjust.' })
    );
    expect(onPressStock).toHaveBeenCalledWith(SAMPLE_PRODUCT_HEALTHY);
  });

  test('shows Low label for low-stock item and adjusts stock via +/-', async () => {
    const onAdjustStock = jest.fn();

    await renderWithProviders(
      <ProductCard
        item={SAMPLE_PRODUCT_LOW}
        onAdjustStock={onAdjustStock}
      />
    );

    expect(screen.getByText('Low')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('icon-add'));
    expect(onAdjustStock).toHaveBeenCalledWith(SAMPLE_PRODUCT_LOW.id, 1);

    await fireEvent.press(screen.getByTestId('icon-remove'));
    expect(onAdjustStock).toHaveBeenCalledWith(SAMPLE_PRODUCT_LOW.id, -1);
  });

  test('shows Out label and disables decrement button when stock is 0', async () => {
    const onAdjustStock = jest.fn();

    await renderWithProviders(
      <ProductCard
        item={SAMPLE_PRODUCT_OUT}
        onAdjustStock={onAdjustStock}
      />
    );

    expect(screen.getByText('Out')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('icon-remove'));
    expect(onAdjustStock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('icon-add'));
    expect(onAdjustStock).toHaveBeenCalledWith(SAMPLE_PRODUCT_OUT.id, 1);
  });

  test('renders real fixture photo when imageUrl is present', async () => {
    const withPhoto = {
      ...SAMPLE_PRODUCT_HEALTHY,
      imageUrl: 'https://cdn.example.com/nordic-pendant.jpg',
    };

    await renderWithProviders(<ProductCard item={withPhoto} />);

    const img = screen.getByLabelText('Nordic Opal Pendant Fixture photo');
    expect(img.props.source).toEqual({
      uri: 'https://cdn.example.com/nordic-pendant.jpg',
    });
  });
});

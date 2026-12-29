import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import StockAdjustModal from '../src/components/StockAdjustModal';
import { renderWithProviders, SAMPLE_PRODUCT_LOW } from './test-utils';

describe('StockAdjustModal UI', () => {
  test('renders nothing when product is null', async () => {
    await renderWithProviders(
      <StockAdjustModal product={null} onClose={jest.fn()} onConfirm={jest.fn()} />
    );
    expect(screen.queryByText('BULK STOCK UPDATE')).toBeNull();
  });

  test('adds stock via preset chip and confirms updated count', async () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);
    const onClose = jest.fn();

    await renderWithProviders(
      <StockAdjustModal
        product={SAMPLE_PRODUCT_LOW}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByText('Halo Linear LED Chandelier')).toBeTruthy();
    expect(screen.getByText('Current')).toBeTruthy();

    await fireEvent.press(screen.getByText('+25'));
    // 3 + 25 = 28
    expect(screen.getByText('28')).toBeTruthy();

    await fireEvent.press(screen.getByText('Restock'));
    await fireEvent.changeText(
      screen.getByPlaceholderText(/Optional note/),
      'Supplier batch #42'
    );

    await fireEvent.press(screen.getByText('Update Stock'));
    expect(onConfirm).toHaveBeenCalledWith(SAMPLE_PRODUCT_LOW.id, 28, {
      movementType: 'manual_add',
      reason: 'Restock',
      note: 'Supplier batch #42',
    });
    expect(onClose).toHaveBeenCalled();
  });

  test('clamps removed stock to 0', async () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);

    await renderWithProviders(
      <StockAdjustModal
        product={SAMPLE_PRODUCT_LOW}
        onClose={jest.fn()}
        onConfirm={onConfirm}
      />
    );

    await fireEvent.press(screen.getByText('− Remove'));
    await fireEvent.press(screen.getByText('−50'));

    expect(screen.getByText('0')).toBeTruthy();

    await fireEvent.press(screen.getByText('Update Stock'));
    expect(onConfirm).toHaveBeenCalledWith(SAMPLE_PRODUCT_LOW.id, 0, {
      movementType: 'manual_remove',
      reason: '',
      note: '',
    });
  });

  test('switches to Set mode, pre-fills current stock, and updates exact amount', async () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);

    await renderWithProviders(
      <StockAdjustModal
        product={SAMPLE_PRODUCT_LOW}
        onClose={jest.fn()}
        onConfirm={onConfirm}
      />
    );

    await fireEvent.press(screen.getByText('Set'));
    const input = screen.getByDisplayValue('3');
    await fireEvent.changeText(input, '42');
    expect(screen.getByText('42')).toBeTruthy();

    await fireEvent.press(screen.getByText('Update Stock'));
    expect(onConfirm).toHaveBeenCalledWith(SAMPLE_PRODUCT_LOW.id, 42, {
      movementType: 'manual_set',
      reason: '',
      note: '',
    });
  });
});

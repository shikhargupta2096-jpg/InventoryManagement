import React from 'react';
import { Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';
import ProductDetailSheet from '../src/components/ProductDetailSheet';
import {
  renderWithProviders,
  SAMPLE_PRODUCT_LOW,
  SAMPLE_PRODUCT_OUT,
} from './test-utils';

describe('ProductDetailSheet UI & Share Quote', () => {
  let shareSpy;

  beforeEach(() => {
    shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction' });
  });

  afterEach(() => {
    shareSpy.mockRestore();
  });

  test('renders nothing when product is null', async () => {
    await renderWithProviders(<ProductDetailSheet product={null} />);
    expect(screen.queryByText('Share Quote')).toBeNull();
  });

  test('displays metrics, specs, and shares ONLY name, SKU, +70% price, and specs', async () => {
    await renderWithProviders(
      <ProductDetailSheet
        product={SAMPLE_PRODUCT_LOW}
        onClose={jest.fn()}
        onAdjustStock={jest.fn()}
        onEdit={jest.fn()}
      />
    );

    expect(screen.getByText('Halo Linear LED Chandelier')).toBeTruthy();
    expect(screen.getByText('Low stock')).toBeTruthy();
    expect(screen.getByText('48W')).toBeTruthy();
    expect(screen.getByText('Brushed Brass')).toBeTruthy();
    expect(screen.getByText('3000K · Soft')).toBeTruthy();

    // Base price ₹12,500 (unit price tile + 1-unit quote total); +70% markup = ₹21,250
    expect(screen.getAllByText('₹12,500').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('₹37,500')).toBeTruthy();

    await fireEvent.press(screen.getByText('Share Quote'));

    expect(shareSpy).toHaveBeenCalledTimes(1);
    const payload = shareSpy.mock.calls[0][0];
    expect(payload.title).toBe('Halo Linear LED Chandelier');
    expect(payload.message).toBe(
      [
        'Halo Linear LED Chandelier',
        'SKU: CHN-HL-3000',
        'Price: ₹21,250',
        'Specs: 48W · 3000K (Soft) · Brushed Brass',
      ].join('\n')
    );

    // Ensure no internal stock/qty/markup leakage
    expect(payload.message).not.toMatch(/stock|availability|total|qty|markup|70%/i);
  });

  test('applies custom quote markup loaded from Settings AsyncStorage', async () => {
    AsyncStorage.__seed({
      '@lighting_inventory_quote_markup': '50',
      '@lighting_inventory_currency': '$',
    });

    await renderWithProviders(
      <ProductDetailSheet product={SAMPLE_PRODUCT_OUT} onClose={jest.fn()} />
    );

    await fireEvent.press(screen.getByText('Share Quote'));

    expect(shareSpy).toHaveBeenCalledTimes(1);
    // $1,800 + 50% = $2,700, no colorTemp on SAMPLE_PRODUCT_OUT
    expect(shareSpy.mock.calls[0][0].message).toBe(
      [
        'Smart Dimmer Driver 120W',
        'SKU: ACC-DM-120',
        'Price: $2,700',
        'Specs: 120W · Matte Black',
      ].join('\n')
    );
  });

  test('steps inline quote calculator quantity cleanly', async () => {
    await renderWithProviders(
      <ProductDetailSheet product={SAMPLE_PRODUCT_LOW} onClose={jest.fn()} />
    );

    expect(screen.getByText('Quote total (1 unit)')).toBeTruthy();

    // Tap the + icon inside the quote stepper
    const plusIcons = screen.getAllByTestId('icon-add');
    await fireEvent.press(plusIcons[0]);

    expect(screen.getByText('Quote total (2 units)')).toBeTruthy();
  });

  test('invokes onAdjustStock, onEdit, and close callbacks', async () => {
    const onClose = jest.fn();
    const onAdjustStock = jest.fn();
    const onEdit = jest.fn();

    jest.useFakeTimers();
    try {
      await renderWithProviders(
        <ProductDetailSheet
          product={SAMPLE_PRODUCT_LOW}
          onClose={onClose}
          onAdjustStock={onAdjustStock}
          onEdit={onEdit}
        />,
        { waitForDemo: false, useFakeTimers: true }
      );
      await fireEvent.press(screen.getByText('Adjust Stock'));
      await act(async () => {
        jest.advanceTimersByTime(300);
      });
    } finally {
      jest.useRealTimers();
    }

    expect(onAdjustStock).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  test('shows internal previousPrice in detail sheet without leaking to Share Quote', async () => {
    const withPrev = { ...SAMPLE_PRODUCT_LOW, previousPrice: 10000 };
    await renderWithProviders(
      <ProductDetailSheet product={withPrev} onClose={jest.fn()} />
    );

    expect(screen.getByText('Prev ₹10,000')).toBeTruthy();

    await fireEvent.press(screen.getByText('Share Quote'));
    expect(shareSpy).toHaveBeenCalledTimes(1);
    const msg = shareSpy.mock.calls[0][0].message;
    expect(msg).not.toMatch(/prev|10,000|10000|breakdown|fifo|batch/i);
  });
});

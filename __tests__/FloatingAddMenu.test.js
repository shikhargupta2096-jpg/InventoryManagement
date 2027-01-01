import React from 'react';
import { BackHandler } from 'react-native';
import { act, fireEvent, screen } from '@testing-library/react-native';
import FloatingAddMenu from '../src/components/FloatingAddMenu';
import { renderWithProviders } from './test-utils';

describe('FloatingAddMenu UI', () => {
  test('opens menu options, triggers callbacks, and handles hardware back', async () => {
    const onAddProduct = jest.fn();
    const onAddCategory = jest.fn();
    const onRecordPurchase = jest.fn();
    const onOpenChange = jest.fn();
    const closeRef = { current: null };

    jest.useFakeTimers();
    try {
      await renderWithProviders(
        <FloatingAddMenu
          onAddProduct={onAddProduct}
          onAddCategory={onAddCategory}
          onRecordPurchase={onRecordPurchase}
          onOpenChange={onOpenChange}
          closeRef={closeRef}
        />,
        { waitForDemo: false, useFakeTimers: true }
      );

      expect(screen.queryByText('Add Product')).toBeNull();
      expect(screen.queryByText('Add Category')).toBeNull();

      await fireEvent.press(
        screen.getByRole('button', { name: 'Add product or category' })
      );

      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(screen.getByText('Add Product')).toBeTruthy();
      expect(screen.getByText('Add Category')).toBeTruthy();
      expect(screen.getByText('Record Purchase')).toBeTruthy();

      await fireEvent.press(screen.getByText('Add Product'));
      await act(async () => {
        jest.advanceTimersByTime(250);
      });

      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(onAddProduct).toHaveBeenCalledTimes(1);

      // Re-open and choose Add Category
      await fireEvent.press(
        screen.getByRole('button', { name: 'Add product or category' })
      );
      await fireEvent.press(screen.getByText('Add Category'));
      await act(async () => {
        jest.advanceTimersByTime(250);
      });
      expect(onAddCategory).toHaveBeenCalledTimes(1);

      // Re-open and choose Record Purchase
      await fireEvent.press(
        screen.getByRole('button', { name: 'Add product or category' })
      );
      await fireEvent.press(screen.getByText('Record Purchase'));
      await act(async () => {
        jest.advanceTimersByTime(250);
      });
      expect(onRecordPurchase).toHaveBeenCalledTimes(1);

      // Re-open and verify hardware back handler dismisses
      const backSpy = jest.spyOn(BackHandler, 'addEventListener');
      await fireEvent.press(
        screen.getByRole('button', { name: 'Add product or category' })
      );
      const backCall = backSpy.mock.calls.find(
        ([event]) => event === 'hardwareBackPress'
      );
      expect(backCall).toBeTruthy();
      await act(async () => {
        expect(backCall[1]()).toBe(true);
      });
      backSpy.mockRestore();
    } finally {
      jest.useRealTimers();
    }
  });
});

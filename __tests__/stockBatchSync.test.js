import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import { useInventory } from '../src/context/InventoryContext';
import { renderWithProviders } from './test-utils';

function StockSyncProbe() {
  const { products, getProductBatches, getProductStockValue, updateProduct } =
    useInventory();
  const target = products.find((p) => p.sku === 'CHN-HL-3000');
  if (!target) return null;

  const activeQty = getProductBatches(target.id).reduce(
    (sum, b) => sum + (Number(b.remainingQty) || 0),
    0
  );
  const stockValue = getProductStockValue(target.id);

  return (
    <View>
      <Text testID="stock">{String(target.stock)}</Text>
      <Text testID="batch-qty">{String(activeQty)}</Text>
      <Text testID="stock-value">{String(stockValue)}</Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Edit stock to 1"
        onPress={() => updateProduct(target.id, { ...target, stock: 1 })}
      />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Edit price only"
        onPress={() => updateProduct(target.id, { ...target, price: 15000 })}
      />
    </View>
  );
}

describe('InventoryContext stock_batches reconciliation on Edit Product', () => {
  test('drains FIFO batches when Edit Product lowers stock', async () => {
    await renderWithProviders(<StockSyncProbe />);

    // Initial seeded mock-2: 3 units @ ₹12,500 = ₹37,500
    expect(screen.getByTestId('stock').props.children).toBe('3');
    expect(screen.getByTestId('batch-qty').props.children).toBe('3');
    expect(screen.getByTestId('stock-value').props.children).toBe('37500');

    await fireEvent.press(
      screen.getByRole('button', { name: 'Edit stock to 1' })
    );

    expect(screen.getByTestId('stock').props.children).toBe('1');
    expect(screen.getByTestId('batch-qty').props.children).toBe('1');
    expect(screen.getByTestId('stock-value').props.children).toBe('12500');
  });

  test('preserves existing FIFO batch costs when Edit Product changes price only', async () => {
    await renderWithProviders(<StockSyncProbe />);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Edit price only' })
    );

    expect(screen.getByTestId('stock').props.children).toBe('3');
    expect(screen.getByTestId('batch-qty').props.children).toBe('3');
    expect(screen.getByTestId('stock-value').props.children).toBe('37500');
  });
});

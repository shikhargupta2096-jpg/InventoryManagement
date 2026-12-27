import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, screen } from '@testing-library/react-native';
import CategoryManagerScreen from '../src/screens/CategoryManagerScreen';
import { createMockNavigation, renderWithProviders } from './test-utils';

describe('CategoryManagerScreen UI', () => {
  let alertSpy;

  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  test('validates empty and duplicate category names', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<CategoryManagerScreen navigation={navigation} />);

    await fireEvent.press(screen.getByText('Add Category'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Missing name',
      'Please enter a category name.'
    );

    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Track Lights, Pendant, Outdoor'),
      'bulb'
    );
    await fireEvent.press(screen.getByText('Add Category'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Category exists',
      'A category named "Bulb" already exists.'
    );
  });

  test('adds, edits, and deletes categories with Undo toast', async () => {
    const navigation = createMockNavigation();
    await renderWithProviders(<CategoryManagerScreen navigation={navigation} />);

    expect(screen.getByText('YOUR CATEGORIES (6)')).toBeTruthy();

    const input = screen.getByPlaceholderText(
      'e.g. Track Lights, Pendant, Outdoor'
    );
    await fireEvent.changeText(input, 'Outdoor');
    await fireEvent.press(screen.getByText('Add Category'));

    expect(screen.getByText('YOUR CATEGORIES (7)')).toBeTruthy();
    expect(screen.getByText('Outdoor')).toBeTruthy();

    // Tap Outdoor row to enter edit mode and rename
    await fireEvent.press(screen.getByText('Outdoor'));
    expect(screen.getByText('EDIT CATEGORY')).toBeTruthy();
    await fireEvent.changeText(
      screen.getByDisplayValue('Outdoor'),
      'Garden Lights'
    );
    await fireEvent.press(screen.getByText('Save Category'));
    expect(screen.getByText('Garden Lights')).toBeTruthy();

    // Delete first category's trash button and verify Undo toast
    const trashIcons = screen.getAllByTestId('icon-trash-outline');
    await fireEvent.press(trashIcons[0]);
    expect(screen.getByText('YOUR CATEGORIES (6)')).toBeTruthy();
    expect(screen.getByText('Undo')).toBeTruthy();
  });
});

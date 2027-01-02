import React, { useState, useLayoutEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { CATEGORY_ICON_OPTIONS } from '../utils/constants';
import { useInventory } from '../context/InventoryContext';
import { useToast } from '../context/ToastContext';
import SlidingChipGroup from '../components/SlidingChipGroup';

export default function CategoryManagerScreen({ navigation }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const {
    categories,
    products,
    addCategory,
    updateCategory,
    deleteCategory,
    restoreCategory,
  } = useInventory();
  const { showToast } = useToast();

  const [editingTarget, setEditingTarget] = useState(null);
  const [label, setLabel] = useState('');
  const [icon, setIcon] = useState(CATEGORY_ICON_OPTIONS[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Categories',
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerBtn}
        >
          <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, styles.headerBtn, theme.colors.textSecondary]);

  const resetForm = () => {
    setEditingTarget(null);
    setLabel('');
    setIcon(CATEGORY_ICON_OPTIONS[0]);
  };

  const handleStartEdit = (cat) => {
    Haptics.selectionAsync().catch(() => {});
    setEditingTarget(cat);
    setLabel(cat.label || cat.key);
    setIcon(cat.icon || 'cube-outline');
  };

  const handleSave = async () => {
    const clean = label.trim();
    if (!clean) {
      Alert.alert('Missing name', 'Please enter a category name.');
      return;
    }

    const duplicate = categories.find(
      (c) =>
        String(c.label || c.key).toLowerCase() === clean.toLowerCase() &&
        c.key !== editingTarget?.key
    );
    if (duplicate) {
      Alert.alert(
        'Category exists',
        `A category named "${duplicate.label}" already exists.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingTarget) {
        await updateCategory(editingTarget, { label: clean, icon });
      } else {
        await addCategory({ label: clean, icon });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      resetForm();
    } catch (err) {
      console.error('Failed saving category:', err);
      Alert.alert('Save failed', 'Could not save category. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (cat) => {
    try {
      const removed = await deleteCategory(cat);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
      if (editingTarget?.key === cat.key) resetForm();
      if (removed) {
        showToast({
          message: `Removed category "${removed.label}"`,
          tone: 'danger',
          actionLabel: 'Undo',
          duration: 5000,
          onAction: () => restoreCategory(removed),
        });
      }
    } catch (err) {
      console.error('Failed deleting category:', err);
      Alert.alert('Delete failed', 'Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>
            {editingTarget ? 'EDIT CATEGORY' : 'NEW CATEGORY'}
          </Text>
          {editingTarget ? (
            <TouchableOpacity onPress={resetForm}>
              <Text style={styles.cancelLink}>Cancel edit</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>Category Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Track Lights, Pendant, Outdoor"
              placeholderTextColor={theme.colors.textTertiary}
              value={label}
              onChangeText={setLabel}
              returnKeyType="done"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.field}>
            <Text style={styles.label}>Icon</Text>
            <SlidingChipGroup
              items={CATEGORY_ICON_OPTIONS.map((name) => ({ key: name }))}
              selectedKey={icon}
              onSelect={setIcon}
              gap={8}
              pillRadius={theme.borderRadius.m}
              itemStyle={styles.iconCell}
              renderItem={(item, active) => (
                <Ionicons
                  name={item.key}
                  size={18}
                  color={
                    active
                      ? theme.colors.primary
                      : theme.colors.textSecondary
                  }
                />
              )}
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveButton, isSubmitting && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={isSubmitting}
          activeOpacity={0.82}
        >
          <Ionicons
            name={editingTarget ? 'checkmark' : 'add'}
            size={18}
            color={theme.colors.textInverse}
          />
          <Text style={styles.saveButtonText}>
            {isSubmitting
              ? 'Saving...'
              : editingTarget
              ? 'Save Category'
              : 'Add Category'}
          </Text>
        </TouchableOpacity>

        <Text style={[styles.sectionLabel, { marginTop: theme.spacing.xl }]}>
          YOUR CATEGORIES ({categories.length})
        </Text>

        <View style={styles.card}>
          {categories.map((cat, idx) => {
            const count = products.filter((p) => p.category === cat.key).length;
            const isLast = idx === categories.length - 1;
            const isBeingEdited = editingTarget?.key === cat.key;
            return (
              <View key={cat.key}>
                <TouchableOpacity
                  style={[
                    styles.catRow,
                    isBeingEdited && styles.catRowEditing,
                  ]}
                  onPress={() => handleStartEdit(cat)}
                  activeOpacity={0.72}
                >
                  <View
                    style={[
                      styles.catIconTile,
                      isBeingEdited && styles.catIconTileActive,
                    ]}
                  >
                    <Ionicons
                      name={cat.icon || 'cube-outline'}
                      size={17}
                      color={
                        isBeingEdited
                          ? theme.colors.primary
                          : theme.colors.textSecondary
                      }
                    />
                  </View>

                  <View style={styles.catMeta}>
                    <Text style={styles.catName}>{cat.label}</Text>
                    <Text style={[styles.catCount, theme.tabular]}>
                      {count} {count === 1 ? 'product' : 'products'}
                    </Text>
                  </View>

                  <View style={styles.catActions}>
                    <TouchableOpacity
                      onPress={() => handleStartEdit(cat)}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                      style={styles.rowActionBtn}
                    >
                      <Ionicons
                        name="create-outline"
                        size={16}
                        color={theme.colors.textTertiary}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDelete(cat)}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                      style={styles.rowActionBtn}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={theme.colors.danger}
                      />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
                {!isLast ? <View style={styles.divider} /> : null}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    flex: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    headerBtn: {
      padding: 4,
    },
    container: {
      flex: 1,
    },
    content: {
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.m,
      paddingBottom: 40,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
      paddingHorizontal: 4,
    },
    sectionLabel: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontWeight: '600',
      letterSpacing: 0.9,
      marginBottom: 8,
      marginLeft: 4,
    },
    cancelLink: {
      color: theme.colors.primary,
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 8,
    },
    card: {
      backgroundColor: theme.colors.glassCard,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.glassBorder,
      borderTopColor: theme.colors.glassTopBorder,
      overflow: 'hidden',
    },
    field: {
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 12,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.border,
      marginLeft: theme.spacing.m,
    },
    label: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontWeight: '500',
      marginBottom: 8,
    },
    input: {
      color: theme.colors.text,
      fontSize: 15,
      paddingVertical: 2,
    },
    iconCell: {
      width: 40,
      height: 40,
    },
    saveButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      paddingVertical: 13,
      marginTop: theme.spacing.m,
    },
    saveButtonDisabled: {
      opacity: 0.6,
    },
    saveButtonText: {
      color: theme.colors.textInverse,
      fontSize: 15,
      fontWeight: '700',
    },
    catRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 11,
      gap: 12,
    },
    catRowEditing: {
      backgroundColor: theme.colors.primaryMuted,
    },
    catIconTile: {
      width: 36,
      height: 36,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    catIconTileActive: {
      backgroundColor: theme.colors.primaryMuted,
      borderColor: theme.colors.primaryBorder,
    },
    catMeta: {
      flex: 1,
    },
    catName: {
      color: theme.colors.text,
      fontSize: 14,
      fontWeight: '600',
    },
    catCount: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      marginTop: 1,
    },
    catActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    rowActionBtn: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.borderRadius.s,
    },
  });

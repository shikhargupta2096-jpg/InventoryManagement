import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { theme } from '../utils/theme';
import { db } from '../config/firebase';
import { collection, addDoc } from 'firebase/firestore';

export default function AddProductScreen({ navigation }) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('');
  const [stock, setStock] = useState('');
  const [minStock, setMinStock] = useState('');
  const [price, setPrice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSave = async () => {
    if (!name || !sku || !stock) {
      Alert.alert('Error', 'Please fill in the required fields (Name, SKU, Stock).');
      return;
    }

    setIsSubmitting(true);
    try {
      // Add to Firebase (mock if not configured)
      await addDoc(collection(db, "products"), {
        name,
        sku,
        category: category || 'Uncategorized',
        stock: parseInt(stock, 10),
        minStock: parseInt(minStock, 10) || 5,
        price: parseFloat(price) || 0,
        createdAt: new Date().toISOString(),
      });
      
      Alert.alert('Success', 'Product added successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (error) {
      console.error("Error adding document: ", error);
      // Fallback for demo if Firebase is unconfigured
      Alert.alert('Demo Mode', 'Firebase not configured. Product logged to console.');
      console.log('New Product:', { name, sku, category, stock, minStock, price });
      navigation.goBack();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.formCard}>
        <Text style={styles.sectionTitle}>Basic Information</Text>
        
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Product Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Modern LED Chandelier"
            placeholderTextColor={theme.colors.textSecondary}
            value={name}
            onChangeText={setName}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>SKU *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. CHN-MD-02"
            placeholderTextColor={theme.colors.textSecondary}
            value={sku}
            onChangeText={setSku}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Category</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Fixture, Bulb, Accessory"
            placeholderTextColor={theme.colors.textSecondary}
            value={category}
            onChangeText={setCategory}
          />
        </View>

        <Text style={[styles.sectionTitle, { marginTop: theme.spacing.m }]}>Inventory & Pricing</Text>
        
        <View style={styles.row}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: theme.spacing.s }]}>
            <Text style={styles.label}>Initial Stock *</Text>
            <TextInput
              style={styles.input}
              placeholder="0"
              placeholderTextColor={theme.colors.textSecondary}
              keyboardType="number-pad"
              value={stock}
              onChangeText={setStock}
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1, marginLeft: theme.spacing.s }]}>
            <Text style={styles.label}>Min Stock Alert</Text>
            <TextInput
              style={styles.input}
              placeholder="5"
              placeholderTextColor={theme.colors.textSecondary}
              keyboardType="number-pad"
              value={minStock}
              onChangeText={setMinStock}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Price ($)</Text>
          <TextInput
            style={styles.input}
            placeholder="0.00"
            placeholderTextColor={theme.colors.textSecondary}
            keyboardType="decimal-pad"
            value={price}
            onChangeText={setPrice}
          />
        </View>
      </View>

      <TouchableOpacity 
        style={[styles.saveButton, isSubmitting && styles.saveButtonDisabled]}
        onPress={handleSave}
        disabled={isSubmitting}
      >
        <Text style={styles.saveButtonText}>
          {isSubmitting ? 'Saving...' : 'Save Product'}
        </Text>
      </TouchableOpacity>
      
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.spacing.m,
  },
  formCard: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.large,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sectionTitle: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: theme.spacing.m,
  },
  inputGroup: {
    marginBottom: theme.spacing.m,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    marginBottom: theme.spacing.xs,
  },
  input: {
    backgroundColor: theme.colors.surfaceLight,
    color: theme.colors.text,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.medium,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  saveButton: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.large,
    alignItems: 'center',
    marginTop: theme.spacing.l,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: theme.colors.background,
    fontSize: 16,
    fontWeight: 'bold',
  }
});

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput } from 'react-native';
import { theme } from '../utils/theme';
import { db } from '../config/firebase';
import { collection, getDocs } from 'firebase/firestore';

export default function InventoryListScreen({ navigation }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch from Firebase (mock fallback if unconfigured)
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, "products"));
        const productList = [];
        querySnapshot.forEach((doc) => {
          productList.push({ id: doc.id, ...doc.data() });
        });
        setProducts(productList);
      } catch (error) {
        console.warn("Firebase not fully configured. Using mock data.", error);
        // Fallback mock data
        setProducts([
          { id: '1', name: 'Vintage Edison Bulb', sku: 'BLB-ED-01', stock: 150, category: 'Bulb', price: 12.99, minStock: 20 },
          { id: '2', name: 'Modern LED Chandelier', sku: 'CHN-MD-02', stock: 5, category: 'Fixture', price: 299.99, minStock: 10 },
          { id: '3', name: 'Industrial Wall Sconce', sku: 'SCN-IND-01', stock: 42, category: 'Fixture', price: 45.00, minStock: 15 },
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.sku.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderProductItem = ({ item }) => {
    const isLowStock = item.stock <= item.minStock;
    return (
      <View style={styles.productCard}>
        <View style={styles.productInfo}>
          <Text style={styles.productName}>{item.name}</Text>
          <Text style={styles.productSku}>SKU: {item.sku}</Text>
          <View style={styles.badgeContainer}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{item.category}</Text>
            </View>
          </View>
        </View>
        <View style={styles.stockInfo}>
          <Text style={styles.stockLabel}>Stock</Text>
          <Text style={[styles.stockValue, isLowStock && styles.lowStockText]}>
            {item.stock}
          </Text>
          {isLowStock && <Text style={styles.lowStockWarning}>Low Stock</Text>}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search products or SKUs..."
          placeholderTextColor={theme.colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>
      
      {loading ? (
        <Text style={styles.loadingText}>Loading inventory...</Text>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          renderItem={renderProductItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      )}
      
      <TouchableOpacity 
        style={styles.fab}
        onPress={() => navigation.navigate('AddProduct')}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  searchContainer: {
    padding: theme.spacing.m,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  searchInput: {
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.medium,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  listContainer: {
    padding: theme.spacing.m,
  },
  productCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.medium,
    padding: theme.spacing.m,
    marginBottom: theme.spacing.m,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: theme.spacing.xs,
  },
  productSku: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginBottom: theme.spacing.s,
  },
  badgeContainer: {
    flexDirection: 'row',
  },
  badge: {
    backgroundColor: theme.colors.surfaceLight,
    paddingHorizontal: theme.spacing.s,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.small,
  },
  badgeText: {
    color: theme.colors.primary,
    fontSize: 12,
  },
  stockInfo: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  stockLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  stockValue: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: 'bold',
  },
  lowStockText: {
    color: theme.colors.primary,
  },
  lowStockWarning: {
    color: theme.colors.primary,
    fontSize: 10,
    marginTop: 2,
  },
  loadingText: {
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: theme.spacing.xl,
  },
  fab: {
    position: 'absolute',
    bottom: theme.spacing.l,
    right: theme.spacing.l,
    backgroundColor: theme.colors.primary,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  fabText: {
    color: theme.colors.background,
    fontSize: 24,
    fontWeight: 'bold',
  }
});

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { theme } from '../utils/theme';

export default function DashboardScreen({ navigation }) {
  // Placeholder data
  const stats = {
    totalItems: 1450,
    totalValue: '$34,500',
    lowStock: 12,
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.greeting}>Welcome back,</Text>
        <Text style={styles.subtitle}>Here is your inventory overview</Text>
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Total Items</Text>
          <Text style={styles.statValue}>{stats.totalItems}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Total Value</Text>
          <Text style={styles.statValue}>{stats.totalValue}</Text>
        </View>
        <View style={[styles.statCard, styles.alertCard]}>
          <Text style={styles.statLabel}>Low Stock Alerts</Text>
          <Text style={[styles.statValue, styles.alertText]}>{stats.lowStock}</Text>
        </View>
      </View>

      <View style={styles.actionsContainer}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => navigation.navigate('InventoryList')}
        >
          <Text style={styles.actionButtonText}>View Product Catalog</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.actionButton, styles.primaryButton]}
          onPress={() => navigation.navigate('AddProduct')}
        >
          <Text style={styles.primaryButtonText}>+ Add New Product</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.spacing.m,
  },
  header: {
    marginVertical: theme.spacing.l,
  },
  greeting: {
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 16,
    marginTop: theme.spacing.xs,
  },
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.xl,
  },
  statCard: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.large,
    width: '48%',
    marginBottom: theme.spacing.m,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  alertCard: {
    borderColor: theme.colors.primary,
    backgroundColor: 'rgba(255, 193, 7, 0.1)', // Subtle amber background
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    marginBottom: theme.spacing.xs,
  },
  statValue: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: 'bold',
  },
  alertText: {
    color: theme.colors.primary,
  },
  actionsContainer: {
    marginTop: theme.spacing.s,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: theme.spacing.m,
  },
  actionButton: {
    backgroundColor: theme.colors.surfaceLight,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.medium,
    marginBottom: theme.spacing.m,
    alignItems: 'center',
  },
  actionButtonText: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '500',
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
  },
  primaryButtonText: {
    color: theme.colors.background,
    fontSize: 16,
    fontWeight: 'bold',
  }
});

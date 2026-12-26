import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

export default function EmptyState({
  icon = 'cube-outline',
  title = 'Nothing here yet',
  subtitle = '',
  actionLabel,
  onAction,
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={26} color={theme.colors.textTertiary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {actionLabel && onAction ? (
        <TouchableOpacity style={styles.button} onPress={onAction}>
          <Text style={styles.buttonText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 56,
      paddingHorizontal: theme.spacing.xl,
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.m,
    },
    title: {
      color: theme.colors.text,
      fontSize: 16,
      fontWeight: '600',
      marginBottom: 6,
      textAlign: 'center',
    },
    subtitle: {
      color: theme.colors.textTertiary,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 19,
      marginBottom: theme.spacing.l,
    },
    button: {
      backgroundColor: theme.colors.primary,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: theme.borderRadius.m,
    },
    buttonText: {
      color: theme.colors.textInverse,
      fontSize: 13,
      fontWeight: '700',
    },
  });

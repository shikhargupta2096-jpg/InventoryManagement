import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

export default function StatusPill({ status = 'in', compact = false }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const statusMap = {
    in: {
      label: 'In Stock',
      color: theme.colors.success,
      bg: theme.colors.successMuted,
    },
    low: {
      label: 'Low',
      color: theme.colors.warning,
      bg: theme.colors.warningMuted,
    },
    out: {
      label: 'Out',
      color: theme.colors.danger,
      bg: theme.colors.dangerMuted,
    },
  };

  const meta = statusMap[status] || statusMap.in;

  return (
    <View
      style={[
        styles.pill,
        compact && styles.pillCompact,
        { backgroundColor: meta.bg },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: meta.color }]} />
      <Text
        style={[
          styles.label,
          compact && styles.labelCompact,
          { color: meta.color },
        ]}
      >
        {meta.label}
      </Text>
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: theme.borderRadius.pill,
      gap: 5,
    },
    pillCompact: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      gap: 4,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    label: {
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.2,
    },
    labelCompact: {
      fontSize: 10,
    },
  });

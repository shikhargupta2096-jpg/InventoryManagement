import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_BUSINESS_PROFILE, hexToRgba } from '../utils/constants';

export default function LoginScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { signingIn, authError, signInWithGoogle, enterDemoMode } = useAuth();

  const handleGooglePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    signInWithGoogle();
  };

  const handleDemoPress = () => {
    Haptics.selectionAsync().catch(() => {});
    enterDemoMode();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Minimal ambient brand hero */}
        <View style={styles.hero}>
          <View style={styles.emblemWrap}>
            <LinearGradient
              pointerEvents="none"
              colors={[
                hexToRgba('#F5B014', theme.isDark ? 0.24 : 0.16),
                hexToRgba('#F5B014', 0),
              ]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Ionicons
              name="sunny-outline"
              size={34}
              color={theme.isDark ? '#F5B014' : '#B45309'}
            />
            <View
              pointerEvents="none"
              style={[
                styles.kelvinBar,
                { backgroundColor: theme.isDark ? '#F5B014' : '#B45309' },
              ]}
            />
          </View>

          <Text style={styles.eyebrow}>INVENTORY &amp; QUOTES</Text>
          <Text style={styles.brandName}>{DEFAULT_BUSINESS_PROFILE.name}</Text>
          <Text style={styles.subtitle}>
            Sign in with Google to sync your lighting catalog, stock alerts,
            quote markup, and PDF brochures securely across devices.
          </Text>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          {authError ? (
            <View style={styles.errorBox}>
              <Ionicons
                name="alert-circle-outline"
                size={16}
                color={theme.colors.danger}
              />
              <Text style={styles.errorText}>{authError}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.googleBtn, signingIn && styles.googleBtnDisabled]}
            activeOpacity={0.84}
            disabled={signingIn}
            onPress={handleGooglePress}
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
          >
            {signingIn ? (
              <ActivityIndicator size="small" color={theme.colors.textInverse} />
            ) : (
              <Ionicons
                name="logo-google"
                size={18}
                color={theme.colors.textInverse}
              />
            )}
            <Text style={styles.googleBtnText}>
              {signingIn ? 'Signing in...' : 'Continue with Google'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.demoBtn}
            activeOpacity={0.72}
            disabled={signingIn}
            onPress={handleDemoPress}
            accessibilityRole="button"
            accessibilityLabel="Continue in Demo Mode"
          >
            <Text style={styles.demoBtnText}>Continue in Demo Mode</Text>
          </TouchableOpacity>

          <Text style={styles.footnote}>
            Each Google account retains its own private cloud database.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    container: {
      flex: 1,
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.l,
      paddingTop: 56,
      paddingBottom: 28,
    },
    hero: {
      alignItems: 'center',
    },
    emblemWrap: {
      width: 78,
      height: 78,
      borderRadius: 22,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      position: 'relative',
      marginBottom: 24,
    },
    kelvinBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 3,
    },
    eyebrow: {
      color: theme.colors.textTertiary,
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 1.4,
      marginBottom: 8,
    },
    brandName: {
      color: theme.colors.text,
      fontSize: 26,
      fontFamily: theme.fonts.bold,
      letterSpacing: -0.6,
      textAlign: 'center',
      lineHeight: 32,
      marginBottom: 12,
    },
    subtitle: {
      color: theme.colors.textSecondary,
      fontSize: 13.5,
      fontFamily: theme.fonts.regular,
      textAlign: 'center',
      lineHeight: 20,
      maxWidth: 320,
    },
    actions: {
      gap: 10,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.colors.dangerMuted,
      borderWidth: 1,
      borderColor: theme.colors.dangerBorder,
      borderRadius: theme.borderRadius.m,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 4,
    },
    errorText: {
      flex: 1,
      color: theme.colors.danger,
      fontSize: 12.5,
      fontFamily: theme.fonts.medium,
      lineHeight: 17,
    },
    googleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      paddingVertical: 15,
    },
    googleBtnDisabled: {
      opacity: 0.65,
    },
    googleBtnText: {
      color: theme.colors.textInverse,
      fontSize: 15,
      fontFamily: theme.fonts.bold,
    },
    demoBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    demoBtnText: {
      color: theme.colors.textSecondary,
      fontSize: 13.5,
      fontFamily: theme.fonts.semibold,
    },
    footnote: {
      color: theme.colors.textTertiary,
      fontSize: 11.5,
      fontFamily: theme.fonts.regular,
      textAlign: 'center',
      marginTop: 6,
    },
  });

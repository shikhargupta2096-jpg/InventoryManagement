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

const BRAND_PARTS = DEFAULT_BUSINESS_PROFILE.name.trim().split(/\s+/);
const BRAND_HEADLINE = BRAND_PARTS[0] || 'LUMINA';
const BRAND_TAGLINE = BRAND_PARTS.slice(1).join(' ');

export default function LoginScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { signingIn, authError, signInWithGoogle, enterDemoMode } = useAuth();

  const accentHex = theme.isDark ? '#F5B014' : '#D97706';

  const handleGooglePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    signInWithGoogle();
  };

  const handleDemoPress = () => {
    Haptics.selectionAsync().catch(() => {});
    enterDemoMode();
  };

  return (
    <View style={styles.root}>
      {/* Background vertical light shaft — strictly behind SafeAreaView, zero elevation */}
      <View pointerEvents="none" style={styles.beamLayer}>
        <LinearGradient
          colors={[
            hexToRgba(accentHex, theme.isDark ? 0.30 : 0.22),
            hexToRgba(accentHex, theme.isDark ? 0.09 : 0.07),
            hexToRgba(accentHex, 0),
          ]}
          locations={[0, 0.44, 0.85]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.beamShaft}
        />
        <View style={[styles.apertureCap, { backgroundColor: accentHex }]} />
      </View>

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.container}>
          {/* Illuminated vertical monogram centerpiece */}
          <View style={styles.hero}>
            <LinearGradient
              colors={[
                hexToRgba(accentHex, 0),
                hexToRgba(accentHex, theme.isDark ? 0.72 : 0.58),
              ]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.hairlineTop}
            />

            <Text style={styles.brandHeadline}>{BRAND_HEADLINE}</Text>

            {BRAND_TAGLINE ? (
              <Text style={styles.brandTagline}>{BRAND_TAGLINE}</Text>
            ) : null}

            <LinearGradient
              colors={[
                hexToRgba(accentHex, theme.isDark ? 0.55 : 0.45),
                hexToRgba(accentHex, 0),
              ]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.hairlineBottom}
            />
          </View>

          {/* Sharp architectural bottom actions */}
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
                <ActivityIndicator
                  size="small"
                  color={theme.colors.textInverse}
                />
              ) : (
                <Ionicons
                  name="logo-google"
                  size={17}
                  color={theme.colors.textInverse}
                />
              )}
              <Text style={styles.googleBtnText}>
                {signingIn ? 'SIGNING IN...' : 'CONTINUE WITH GOOGLE'}
              </Text>
            </TouchableOpacity>

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>or</Text>
              <View style={styles.orLine} />
            </View>

            <TouchableOpacity
              style={styles.demoBtn}
              activeOpacity={0.72}
              disabled={signingIn}
              onPress={handleDemoPress}
              accessibilityRole="button"
              accessibilityLabel="Continue in Demo Mode"
            >
              <Text style={styles.demoBtnText}>DEMO SHOWROOM</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    beamLayer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      zIndex: 0,
    },
    beamShaft: {
      width: 152,
      flex: 1,
    },
    apertureCap: {
      position: 'absolute',
      top: 0,
      width: 54,
      height: 3.5,
      borderBottomLeftRadius: 6,
      borderBottomRightRadius: 6,
    },
    safeArea: {
      flex: 1,
      backgroundColor: 'transparent',
      zIndex: 1,
    },
    container: {
      flex: 1,
      width: '100%',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.l,
      paddingTop: 32,
      paddingBottom: 28,
    },
    hero: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    hairlineTop: {
      width: 1,
      height: 48,
      marginBottom: 22,
    },
    brandHeadline: {
      color: theme.colors.text,
      fontSize: 32,
      fontFamily: theme.fonts.bold,
      letterSpacing: 8,
      paddingLeft: 8,
      textAlign: 'center',
    },
    brandTagline: {
      color: theme.colors.textSecondary,
      fontSize: 11,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 2.2,
      textTransform: 'uppercase',
      textAlign: 'center',
      marginTop: 12,
      paddingHorizontal: 12,
    },
    hairlineBottom: {
      width: 1,
      height: 48,
      marginTop: 22,
    },
    actions: {
      width: '100%',
      gap: 12,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.colors.dangerMuted,
      borderWidth: 1,
      borderColor: theme.colors.dangerBorder,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 2,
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
      borderRadius: 8,
      paddingVertical: 15,
    },
    googleBtnDisabled: {
      opacity: 0.65,
    },
    googleBtnText: {
      color: theme.colors.textInverse,
      fontSize: 12.5,
      fontFamily: theme.fonts.bold,
      letterSpacing: 1.1,
    },
    orRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    orLine: {
      flex: 1,
      height: 1,
      backgroundColor: theme.colors.border,
    },
    orText: {
      color: theme.colors.textTertiary,
      fontSize: 12,
      fontFamily: theme.fonts.regular,
    },
    demoBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 13,
      borderRadius: 8,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.borderStrong,
    },
    demoBtnText: {
      color: theme.colors.text,
      fontSize: 12,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 1.1,
    },
  });

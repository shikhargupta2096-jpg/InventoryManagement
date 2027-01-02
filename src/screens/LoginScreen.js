import React, { useMemo } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_BUSINESS_PROFILE } from '../utils/constants';

const LINEAR_BLADE_LIGHT = require('../../assets/login/linear-blade-light.png');
const LINEAR_BLADE_DARK = require('../../assets/login/linear-blade-dark.png');

const BRAND_PARTS = DEFAULT_BUSINESS_PROFILE.name.trim().split(/\s+/);
const RAW_HEADLINE = BRAND_PARTS[0] || 'LUMINA';
const BRAND_HEADLINE =
  RAW_HEADLINE.charAt(0).toUpperCase() + RAW_HEADLINE.slice(1).toLowerCase();
const BRAND_TAGLINE = BRAND_PARTS.slice(1).join(' ');

export default function LoginScreen() {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { signingIn, authError, signInWithGoogle } = useAuth();

  const fixtureWidth = Math.min(width, 460);
  const fixtureHeight = Math.round(fixtureWidth * (620 / 390));

  const handleGooglePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    signInWithGoogle();
  };

  return (
    <View style={styles.root}>
      {/* Background Linear Blade Pendant — sibling behind SafeAreaView, zero elevation */}
      <View pointerEvents="none" style={styles.artworkLayer}>
        <Image
          source={theme.isDark ? LINEAR_BLADE_DARK : LINEAR_BLADE_LIGHT}
          style={[
            styles.fixtureImage,
            { width: fixtureWidth, height: fixtureHeight },
          ]}
          resizeMode="contain"
          accessible={false}
        />
      </View>

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.container}>
          {/* Open showroom breathing room for the pendant & light curtain */}
          <View style={styles.topSpacer} />

          <View style={styles.lowerContent}>
            {/* Left-aligned editorial serif wordmark */}
            <View style={styles.brandBlock}>
              <Text style={styles.brandHeadline}>{BRAND_HEADLINE}</Text>
              {BRAND_TAGLINE ? (
                <Text style={styles.brandTagline}>{BRAND_TAGLINE}</Text>
              ) : null}
            </View>

            {/* Sharp 8px architectural auth actions */}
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
                activeOpacity={0.85}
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
                  <View style={styles.googleBadge}>
                    <Text style={styles.googleBadgeText}>G</Text>
                  </View>
                )}
                <Text style={styles.googleBtnText}>
                  {signingIn ? 'Signing in...' : 'Continue with Google'}
                </Text>
              </TouchableOpacity>
            </View>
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
    artworkLayer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      overflow: 'hidden',
      zIndex: 0,
    },
    fixtureImage: {
      position: 'absolute',
      top: 0,
    },
    safeArea: {
      flex: 1,
      backgroundColor: 'transparent',
      zIndex: 1,
    },
    container: {
      flex: 1,
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
      paddingHorizontal: 26,
      paddingBottom: 28,
    },
    topSpacer: {
      flex: 1,
    },
    lowerContent: {
      width: '100%',
    },
    brandBlock: {
      alignItems: 'flex-start',
      marginBottom: 42,
    },
    brandHeadline: {
      color: theme.colors.text,
      fontSize: 58,
      lineHeight: 62,
      fontFamily: 'CormorantGaramond_400Regular',
      letterSpacing: -0.5,
    },
    brandTagline: {
      color: theme.isDark ? '#C5A059' : '#5E5649',
      fontSize: 10.5,
      fontFamily: theme.fonts.medium,
      letterSpacing: 2.5,
      textTransform: 'uppercase',
      marginTop: 8,
    },
    actions: {
      width: '100%',
      gap: 10,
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
      gap: 11,
      backgroundColor: theme.colors.primary,
      borderRadius: 8,
      paddingVertical: 14,
      paddingHorizontal: 18,
    },
    googleBtnDisabled: {
      opacity: 0.65,
    },
    googleBadge: {
      width: 24,
      height: 24,
      borderRadius: 5,
      backgroundColor: theme.isDark ? '#EFECE6' : '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    googleBadgeText: {
      color: '#141311',
      fontSize: 13.5,
      fontFamily: theme.fonts.bold,
      includeFontPadding: false,
      textAlignVertical: 'center',
    },
    googleBtnText: {
      color: theme.colors.textInverse,
      fontSize: 14,
      fontFamily: theme.fonts.semibold,
      letterSpacing: 0.2,
    },
  });

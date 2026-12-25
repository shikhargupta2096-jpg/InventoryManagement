import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from './ThemeContext';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);
  const anim = useRef(new Animated.Value(0)).current;

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const hideToast = useCallback(() => {
    clearTimer();
    Animated.timing(anim, {
      toValue: 0,
      duration: 160,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setToast(null);
    });
  }, [anim]);

  const showToast = useCallback(
    ({
      message,
      tone = 'default',
      actionLabel,
      onAction,
      duration = 4500,
    }) => {
      clearTimer();
      setToast({
        id: Date.now(),
        message,
        tone,
        actionLabel,
        onAction,
      });

      anim.setValue(0);
      Animated.spring(anim, {
        toValue: 1,
        stiffness: 340,
        damping: 26,
        mass: 0.8,
        useNativeDriver: true,
      }).start();

      timerRef.current = setTimeout(() => {
        hideToast();
      }, duration);
    },
    [anim, hideToast]
  );

  useEffect(() => () => clearTimer(), []);

  const handleAction = () => {
    if (!toast?.onAction) return;
    const actionFn = toast.onAction;
    Haptics.selectionAsync().catch(() => {});
    hideToast();
    actionFn();
  };

  const bottomOffset = Math.max(insets.bottom, 12) + 72;

  const iconName =
    toast?.tone === 'success'
      ? 'checkmark-circle'
      : toast?.tone === 'danger'
      ? 'trash-outline'
      : 'information-circle-outline';

  const iconColor =
    toast?.tone === 'success'
      ? theme.colors.success
      : toast?.tone === 'danger'
      ? theme.colors.danger
      : theme.colors.primary;

  const value = useMemo(
    () => ({ showToast, hideToast }),
    [showToast, hideToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrapper,
            {
              bottom: bottomOffset,
              opacity: anim,
              transform: [
                {
                  translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0],
                  }),
                },
                {
                  scale: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.95, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.pill}>
            <Ionicons name={iconName} size={17} color={iconColor} />
            <Text style={styles.message} numberOfLines={2}>
              {toast.message}
            </Text>

            {toast.actionLabel && toast.onAction ? (
              <TouchableOpacity
                onPress={handleAction}
                style={styles.actionBtn}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                activeOpacity={0.7}
              >
                <Text style={styles.actionText}>{toast.actionLabel}</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={hideToast}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Ionicons
                  name="close"
                  size={15}
                  color={theme.colors.textTertiary}
                />
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

const createStyles = (theme) =>
  StyleSheet.create({
    wrapper: {
      position: 'absolute',
      left: 16,
      right: 84, // Never overlaps bottom-right + FAB
      zIndex: 80,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      backgroundColor: theme.isDark ? '#1E1E22' : '#1C1917',
      borderWidth: 1,
      borderColor: theme.isDark
        ? 'rgba(255, 255, 255, 0.14)'
        : 'rgba(255, 255, 255, 0.08)',
      borderRadius: theme.borderRadius.l,
      paddingHorizontal: 13,
      paddingVertical: 11,
      ...Platform.select({
        ios: {
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.38,
          shadowRadius: 16,
        },
        android: {
          elevation: 14,
        },
      }),
    },
    message: {
      flex: 1,
      color: '#FAFAFA',
      fontSize: 12.5,
      fontFamily: theme.fonts.medium,
      lineHeight: 17,
    },
    actionBtn: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: theme.borderRadius.s,
      backgroundColor: 'rgba(245, 176, 20, 0.18)',
    },
    actionText: {
      color: '#FFC94D',
      fontSize: 12,
      fontFamily: theme.fonts.bold,
      letterSpacing: 0.2,
    },
  });

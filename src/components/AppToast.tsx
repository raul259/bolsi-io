import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, DARK_COLORS } from '../constants/theme';
import { useColors } from '../hooks/useColors';

/**
 * Aviso breve no bloqueante. Sustituye a ToastAndroid, que solo existe en
 * Android (en iPhone y en la version web no se veia nada).
 */
export type ToastType = 'success' | 'error' | 'info';

interface ToastState {
  id: number;
  message: string;
  type: ToastType;
  action?: ToastAction;
}

export interface ToastAction {
  label: string;
  onPress: () => void;
}

const useToastStore = create<{ toast: ToastState | null }>(() => ({ toast: null }));

let nextId = 1;

export function showToast(message: string, type: ToastType = 'success', action?: ToastAction) {
  useToastStore.setState({ toast: { id: nextId++, message, type, action } });
}

/** Aviso con boton "Deshacer" (por ejemplo tras borrar algo). */
export function showUndoToast(message: string, onUndo: () => void) {
  showToast(message, 'info', { label: 'Deshacer', onPress: onUndo });
}

const FADE_MS = 200;
const VISIBLE_MS = 2200;
const VISIBLE_WITH_ACTION_MS = 5000;

/** Se monta una sola vez en la raiz de la app, como ultimo hijo. */
export function AppToastHost() {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const insets = useSafeAreaInsets();
  const toast = useToastStore((s) => s.toast);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    if (!toast) return;
    opacity.setValue(0);
    translateY.setValue(12);

    const animation = Animated.sequence([
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: FADE_MS, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: FADE_MS, useNativeDriver: true }),
      ]),
      Animated.delay(toast.action ? VISIBLE_WITH_ACTION_MS : VISIBLE_MS),
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 12, duration: FADE_MS, useNativeDriver: true }),
      ]),
    ]);

    animation.start(({ finished }) => {
      if (finished) {
        useToastStore.setState((s) => (s.toast?.id === toast.id ? { toast: null } : s));
      }
    });

    return () => animation.stop();
  }, [toast?.id]);

  if (!toast) return null;

  const handleAction = () => {
    const { action, id } = toast;
    if (!action) return;
    action.onPress();
    useToastStore.setState((s) => (s.toast?.id === id ? { toast: null } : s));
  };

  const actionColor = COLORS === DARK_COLORS ? COLORS.primaryLight : COLORS.primary;

  const icon =
    toast.type === 'error'
      ? { name: 'alert-circle' as const, color: COLORS.danger }
      : toast.type === 'info'
      ? { name: 'information-circle' as const, color: COLORS.info }
      : { name: 'checkmark-circle' as const, color: COLORS.success };

  return (
    <Animated.View
      pointerEvents={toast.action ? 'box-none' : 'none'}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        styles.container,
        { bottom: insets.bottom + 80, opacity, transform: [{ translateY }] },
      ]}
    >
      <Ionicons name={icon.name} size={20} color={icon.color} />
      <Text style={styles.text}>{toast.message}</Text>
      {toast.action && (
        <TouchableOpacity onPress={handleAction} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.actionText, { color: actionColor }]}>{toast.action.label}</Text>
        </TouchableOpacity>
      )}
    </Animated.View>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: {
      position: 'absolute',
      alignSelf: 'center',
      maxWidth: '90%',
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      backgroundColor: C.bgCard,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.full,
      paddingVertical: SPACING.sm + 2,
      paddingHorizontal: SPACING.md,
      zIndex: 9999,
      elevation: 24,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
    },
    text: {
      flexShrink: 1,
      color: C.textPrimary,
      fontSize: FONTS.sizes.md,
      fontWeight: FONTS.weights.medium,
      fontFamily: FONTS.regular,
    },
    actionText: {
      fontSize: FONTS.sizes.md,
      fontWeight: FONTS.weights.bold,
      fontFamily: FONTS.regular,
    },
  });
}

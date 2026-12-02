import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, DARK_COLORS, font } from '../constants/theme';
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

// Cola sencilla: un toast visible y hasta MAX_QUEUE pendientes
const MAX_QUEUE = 3;

const useToastStore = create<{ toast: ToastState | null; queue: ToastState[] }>(() => ({
  toast: null,
  queue: [],
}));

let nextId = 1;

export function showToast(message: string, type: ToastType = 'success', action?: ToastAction) {
  const { toast, queue } = useToastStore.getState();
  // Sin duplicados: ni sobre el visible ni sobre los pendientes
  if (toast?.message === message || queue.some((q) => q.message === message)) return;
  const next: ToastState = { id: nextId++, message, type, action };
  if (!toast) {
    useToastStore.setState({ toast: next });
    return;
  }
  // Descarta los mas antiguos pendientes si se supera el limite
  useToastStore.setState({ queue: [...queue, next].slice(-MAX_QUEUE) });
}

// Cierra el toast con ese id y pasa al siguiente de la cola
function dismissToast(id: number) {
  useToastStore.setState((s) => {
    if (s.toast?.id !== id) return s;
    const [next, ...rest] = s.queue;
    return { toast: next ?? null, queue: rest };
  });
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
      if (finished) dismissToast(toast.id);
    });

    return () => animation.stop();
  }, [toast?.id]);

  if (!toast) return null;

  const handleAction = () => {
    const { action, id } = toast;
    if (!action) return;
    action.onPress();
    dismissToast(id);
  };

  const actionColor = COLORS.isDark ? '#0F766E' : '#5EEAD4';

  // El toast va invertido: sobre fondo negro (tema claro) el rojo oscuro no contrasta
  const dangerColor = COLORS.isDark ? COLORS.danger : DARK_COLORS.danger;

  const icon =
    toast.type === 'error'
      ? { name: 'alert-circle' as const, color: dangerColor }
      : toast.type === 'info'
      ? { name: 'information-circle' as const, color: COLORS.bg }
      : { name: 'checkmark-circle' as const, color: COLORS.bg };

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
      maxWidth: 480,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      backgroundColor: C.textPrimary,
      borderRadius: BORDER_RADIUS.md,
      paddingVertical: SPACING.sm + 2,
      paddingHorizontal: SPACING.md,
      zIndex: 9999,
    },
    text: {
      flexShrink: 1,
      color: C.bg,
      fontSize: FONTS.sizes.md,
      ...font('medium'),
    },
    actionText: {
      fontSize: FONTS.sizes.md,
      ...font('bold'),
    },
  });
}

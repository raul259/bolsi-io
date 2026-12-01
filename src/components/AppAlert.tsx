import React, { useMemo } from 'react';
import { Modal, View, Text, StyleSheet, Pressable } from 'react-native';
import { create } from 'zustand';
import { SPACING, FONTS, BORDER_RADIUS, ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import Button from './Button';

/**
 * Sustituto de Alert.alert con los colores y la tipografia de la app.
 * Mismos argumentos que Alert.alert, asi que basta con cambiar la llamada.
 * Ademas funciona en la version web (PWA), donde Alert.alert no hace nada.
 */
export interface AppAlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface AppAlertOptions {
  /** Texto destacado en grande (p. ej. el codigo del hogar). */
  highlight?: string;
}

interface AlertRequest {
  title: string;
  message?: string;
  buttons: AppAlertButton[];
  options?: AppAlertOptions;
}

interface AlertQueueState {
  queue: AlertRequest[];
}

const useAlertQueue = create<AlertQueueState>(() => ({ queue: [] }));

export function appAlert(
  title: string,
  message?: string,
  buttons?: AppAlertButton[],
  options?: AppAlertOptions
) {
  const request: AlertRequest = {
    title,
    message,
    buttons: buttons && buttons.length > 0 ? buttons : [{ text: 'OK' }],
    options,
  };
  useAlertQueue.setState((s) => ({ queue: [...s.queue, request] }));
}

function closeCurrent() {
  useAlertQueue.setState((s) => ({ queue: s.queue.slice(1) }));
}

/** Se monta una sola vez en la raiz de la app. */
export function AppAlertHost() {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const current = useAlertQueue((s) => s.queue[0]);

  if (!current) return null;

  const stacked = current.buttons.length > 2;
  const cancelButton = current.buttons.find((b) => b.style === 'cancel');

  const press = (button?: AppAlertButton) => {
    // Cerrar antes de ejecutar: el onPress puede abrir otro aviso
    closeCurrent();
    button?.onPress?.();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => press(cancelButton)}>
      <Pressable style={styles.overlay} onPress={cancelButton ? () => press(cancelButton) : undefined}>
        <Pressable style={styles.box} onPress={() => {}}>
          <Text style={styles.title}>{current.title}</Text>
          {current.options?.highlight ? (
            <View style={styles.highlightBox}>
              <Text style={styles.highlight} selectable>{current.options.highlight}</Text>
            </View>
          ) : null}
          {current.message ? <Text style={styles.message}>{current.message}</Text> : null}

          <View style={[styles.buttons, stacked && styles.buttonsStacked]}>
            {current.buttons.map((b, i) => {
              const isCancel = b.style === 'cancel';
              const isDestructive = b.style === 'destructive';
              return (
                <Button
                  key={`${b.text}-${i}`}
                  title={b.text}
                  variant={isCancel ? 'secondary' : isDestructive ? 'danger' : 'primary'}
                  fullWidth={stacked}
                  style={stacked ? undefined : styles.buttonFlex}
                  onPress={() => press(b)}
                />
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: C.overlay,
      justifyContent: 'center',
      padding: SPACING.lg,
    },
    box: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.xl,
      borderWidth: 1,
      borderColor: C.border,
      padding: SPACING.lg,
      width: '100%',
      maxWidth: 420,
      alignSelf: 'center',
    },
    title: {
      color: C.textPrimary,
      fontSize: FONTS.sizes.xl,
      fontWeight: FONTS.weights.bold,
      fontFamily: FONTS.bold,
      marginBottom: SPACING.sm,
    },
    message: {
      color: C.textSecondary,
      fontSize: FONTS.sizes.md,
      fontFamily: FONTS.regular,
      lineHeight: 22,
    },
    highlightBox: {
      backgroundColor: C.bgCardLight,
      borderRadius: BORDER_RADIUS.lg,
      paddingVertical: SPACING.md,
      marginVertical: SPACING.sm,
      alignItems: 'center',
    },
    highlight: {
      color: C.primaryLight,
      fontSize: FONTS.sizes.xxxl,
      fontWeight: FONTS.weights.heavy,
      letterSpacing: 6,
    },
    buttons: {
      flexDirection: 'row',
      gap: SPACING.sm,
      marginTop: SPACING.lg,
    },
    buttonsStacked: { flexDirection: 'column' },
    buttonFlex: { flex: 1 },
  });
}

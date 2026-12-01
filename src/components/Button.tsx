import React, { useMemo } from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SPACING, FONTS, BORDER_RADIUS, ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';

/** Boton unico de la app. */
interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
  size?: 'md' | 'sm';
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export default function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const C = useColors();
  const styles = useMemo(() => makeStyles(C), [C]);

  const isSecondary = variant === 'secondary';
  const textColor = isSecondary ? C.textPrimary : C.onPrimary;
  const isSm = size === 'sm';

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled, busy: loading }}
      hitSlop={isSm ? 8 : undefined}
      style={[
        styles.base,
        isSm ? styles.sm : styles.md,
        styles[variant],
        fullWidth && styles.fullWidth,
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={isSm ? 16 : 18} color={textColor} /> : null}
          <Text
            style={[
              styles.text,
              { color: textColor, fontSize: isSm ? FONTS.sizes.sm : FONTS.sizes.md },
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const makeStyles = (C: ColorScheme) =>
  StyleSheet.create({
    base: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.sm,
      borderRadius: BORDER_RADIUS.full,
    },
    md: { minHeight: 48, paddingHorizontal: SPACING.lg },
    sm: { minHeight: 36, paddingHorizontal: SPACING.md },
    primary: { backgroundColor: C.primary },
    danger: { backgroundColor: C.danger },
    success: { backgroundColor: C.success },
    secondary: {
      backgroundColor: C.bgCardLight,
      borderWidth: 1,
      borderColor: C.border,
    },
    fullWidth: { alignSelf: 'stretch' },
    disabled: { opacity: 0.4 },
    text: { fontWeight: FONTS.weights.bold },
  });

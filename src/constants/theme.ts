// ============================================================
// TEMA VISUAL - COLORES Y TIPOGRAFIA
// ============================================================

export const DARK_COLORS = {
  bg: '#0F0F1A',
  bgCard: '#1A1A2E',
  bgCardLight: '#252540',
  bgInput: '#1E1E35',

  primary: '#6C63FF',
  primaryLight: '#8B85FF',
  primaryDark: '#4A44CC',

  secondary: '#F59E0B',

  textPrimary: '#FFFFFF',
  textSecondary: '#A0A0C0',
  textMuted: '#8A8AAE',

  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#06B6D4',

  // Texto/icono sobre fondos primary, success o danger
  onPrimary: '#FFFFFF',
  // Fondo semitransparente de los modales
  overlay: 'rgba(0,0,0,0.6)',

  border: '#2A2A45',

  gradientPrimary: ['#6C63FF', '#4A44CC'] as string[],
  gradientDanger: ['#EF4444', '#B91C1C'] as string[],
  gradientSuccess: ['#22C55E', '#15803D'] as string[],
  gradientCard: ['#1A1A2E', '#252540'] as string[],
};

export const LIGHT_COLORS = {
  bg: '#F0F0FF',
  bgCard: '#FFFFFF',
  bgCardLight: '#E8E8F8',
  bgInput: '#F5F5FF',

  primary: '#6C63FF',
  primaryLight: '#8B85FF',
  primaryDark: '#4A44CC',

  secondary: '#F59E0B',

  textPrimary: '#0F0F1A',
  textSecondary: '#3A3A5A',
  textMuted: '#7070A0',

  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#06B6D4',

  // Texto/icono sobre fondos primary, success o danger
  onPrimary: '#FFFFFF',
  // Fondo semitransparente de los modales
  overlay: 'rgba(0,0,0,0.6)',

  border: '#D8D8F0',

  gradientPrimary: ['#6C63FF', '#4A44CC'] as string[],
  gradientDanger: ['#EF4444', '#B91C1C'] as string[],
  gradientSuccess: ['#22C55E', '#15803D'] as string[],
  gradientCard: ['#FFFFFF', '#E8E8F8'] as string[],
};

// Alias por compatibilidad
export const COLORS = DARK_COLORS;

export type ColorScheme = typeof DARK_COLORS;

export const FONTS = {
  regular: 'System',
  medium: 'System',
  bold: 'System',
  sizes: {
    xs: 12,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  weights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    heavy: '800',
  },
} as const;

// Estilo compartido de las etiquetas de seccion (minuscula normal, sin espaciado)
export const LABEL_TEXT = { fontSize: 13, fontWeight: '600' as const };

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const BORDER_RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

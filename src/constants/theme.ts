// ============================================================
// TEMA VISUAL - COLORES Y TIPOGRAFIA
// Direccion visual Ink: papel blanco, negro sin matiz, Epilogue, lineas de 1px, un unico acento teal (entra dinero / accion principal)
// ============================================================

export const DARK_COLORS = {
  isDark: true as boolean,

  bg: '#0B0B0C',
  bgCard: '#141416',
  bgCardLight: '#1C1C1F',
  bgInput: '#18181B',

  primary: '#2DD4BF',
  primaryLight: '#5EEAD4',
  primaryDark: '#14B8A6',

  secondary: '#FBBF24',

  textPrimary: '#F4F4F5',
  textSecondary: '#A1A1AA',
  textMuted: '#8B8B94',

  success: '#2DD4BF',
  warning: '#FBBF24',
  danger: '#F87171',
  info: '#A1A1AA',

  // Texto/icono sobre fondos primary, success o danger
  onPrimary: '#0A0A0A',
  // Fondo semitransparente de los modales
  overlay: 'rgba(0,0,0,0.6)',

  border: '#27272A',

  gradientPrimary: ['#2DD4BF', '#14B8A6'] as string[],
  gradientDanger: ['#F87171', '#B91C1C'] as string[],
  gradientSuccess: ['#2DD4BF', '#0F766E'] as string[],
  gradientCard: ['#141416', '#1C1C1F'] as string[],
};

export const LIGHT_COLORS = {
  isDark: false as boolean,

  bg: '#FFFFFF',
  bgCard: '#FFFFFF',
  bgCardLight: '#F4F4F5',
  bgInput: '#FFFFFF',

  primary: '#0F766E',
  primaryLight: '#0F766E',
  primaryDark: '#115E59',

  secondary: '#B45309',

  textPrimary: '#0A0A0A',
  textSecondary: '#52525B',
  textMuted: '#6B6B73',

  success: '#0F766E',
  warning: '#B45309',
  danger: '#B91C1C',
  info: '#3F3F46',

  // Texto/icono sobre fondos primary, success o danger
  onPrimary: '#FFFFFF',
  // Fondo semitransparente de los modales
  overlay: 'rgba(10,10,10,0.4)',

  border: '#E4E4E7',

  gradientPrimary: ['#0F766E', '#115E59'] as string[],
  gradientDanger: ['#B91C1C', '#7F1D1D'] as string[],
  gradientSuccess: ['#0F766E', '#115E59'] as string[],
  gradientCard: ['#FFFFFF', '#F4F4F5'] as string[],
};

// Alias por compatibilidad
export const COLORS = DARK_COLORS;

export type ColorScheme = typeof DARK_COLORS;

/** Aclara el color grafito de las categorias en modo oscuro para que se vea. */
export function categoryTint(color: string, C: ColorScheme): string {
  return C.isDark && color === '#3F3F46' ? '#A1A1AA' : color;
}

export const FONTS = {
  regular: 'Epilogue_400Regular',
  medium: 'Epilogue_500Medium',
  bold: 'Epilogue_700Bold',
  family: {
    regular: 'Epilogue_400Regular',
    medium: 'Epilogue_500Medium',
    semibold: 'Epilogue_600SemiBold',
    bold: 'Epilogue_700Bold',
    heavy: 'Epilogue_800ExtraBold',
  },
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

// En Android una fuente personalizada no cambia de grosor con fontWeight:
// hay que usar la familia de cada peso. Por eso los estilos usan
// `...font('bold')` en vez de fontWeight.
export function font(weight: keyof typeof FONTS.family = 'regular') {
  return { fontFamily: FONTS.family[weight] };
}

// Estilo compartido de las etiquetas de seccion (minuscula normal, sin espaciado)
export const LABEL_TEXT = { fontSize: 13, ...font('semibold') };

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const BORDER_RADIUS = {
  sm: 4,
  md: 6,
  lg: 6,
  xl: 8,
  full: 9999,
};

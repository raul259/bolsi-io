import { useWindowDimensions, ViewStyle } from 'react-native';

export type Breakpoint = 'phone' | 'tablet' | 'desktop';

export const CONTENT_MAX_WIDTH: Record<Breakpoint, number | undefined> = {
  phone: undefined,
  tablet: 720,
  desktop: 1120,
};

/** Ancho de la barra lateral en escritorio. */
export const SIDEBAR_WIDTH = 220;

export function getBreakpoint(width: number): Breakpoint {
  if (width < 600) return 'phone';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function useBreakpoint(): Breakpoint {
  const { width } = useWindowDimensions();
  return getBreakpoint(width);
}

/** Estilo que centra el contenido con el ancho maximo del breakpoint actual. */
export function useContentWidthStyle(): ViewStyle {
  const bp = useBreakpoint();
  const maxWidth = CONTENT_MAX_WIDTH[bp];
  return maxWidth === undefined
    ? { width: '100%', alignSelf: 'center' }
    : { width: '100%', maxWidth, alignSelf: 'center' };
}

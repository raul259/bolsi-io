import { DARK_COLORS, LIGHT_COLORS } from '../constants/theme';
import { useThemeStore } from '../store/themeStore';

export function useColors() {
  const isDark = useThemeStore((state) => state.isDark);
  return isDark ? DARK_COLORS : LIGHT_COLORS;
}

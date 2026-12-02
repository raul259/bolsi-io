import { useSettingsStore } from '../store/settingsStore';

// Suscribe el componente a la moneda elegida (fuerza re-render al cambiarla)
export function useCurrency() {
  return useSettingsStore((s) => s.currency);
}

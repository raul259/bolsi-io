import { useSettingsStore } from '../store/settingsStore';
import { currencySymbol } from '../constants/currencies';

// ============================================================
// UTILIDADES DE FORMATO
// ============================================================

/**
 * Formatea un numero como moneda en euros.
 * Ej: 1250.5 -> "1.250,50 €"
 */
const currencyFormatters = new Map<string, Intl.NumberFormat | null>();

// Formateador cacheado por moneda y locale; narrowSymbol -> symbol -> null (sin soporte)
function getCurrencyFormatter(cur: string, locale: string): Intl.NumberFormat | null {
  const key = `${locale}|${cur}`;
  if (currencyFormatters.has(key)) return currencyFormatters.get(key) ?? null;
  let fmt: Intl.NumberFormat | null = null;
  for (const display of ['narrowSymbol', 'symbol'] as const) {
    try {
      const digits = new Intl.NumberFormat('es-ES', { style: 'currency', currency: cur }).resolvedOptions()
        .maximumFractionDigits;
      fmt = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: cur,
        currencyDisplay: display,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
      break;
    } catch {
      fmt = null;
    }
  }
  currencyFormatters.set(key, fmt);
  return fmt;
}

export function formatCurrency(amount: number, currency?: string, locale = 'es-ES'): string {
  const cur = currency ?? useSettingsStore.getState().currency;
  const fmt = getCurrencyFormatter(cur, locale);
  if (fmt) return fmt.format(amount);
  return `${amount.toFixed(2).replace('.', ',')} ${cur}`;
}

/**
 * Formatea un numero como kilometros.
 * Ej: 52000 -> "52.000 km"
 */
export function formatKm(km: number): string {
  return `${new Intl.NumberFormat('es-ES').format(km)} km`;
}

/**
 * Devuelve el nombre del mes en español capitalizado.
 * Ej: "2024-03" -> "Marzo"
 */
export function getMonthName(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(year, m - 1, 1);
  return date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
}

/**
 * Formatea un precio por litro.
 * Ej: 1.659 -> "1,66 €/L"
 */
export function formatPricePerLiter(price: number): string {
  return `${price.toFixed(3).replace('.', ',')} ${currencySymbol(useSettingsStore.getState().currency)}/L`;
}

/**
 * Convierte un importe a formato compacto para espacios reducidos.
 * Ej: 1250 -> "1,25k €" | 45 -> "45,00 €"
 */
export function formatCompact(amount: number): string {
  if (amount >= 1000) {
    return `${(amount / 1000).toFixed(2).replace('.', ',')}k ${currencySymbol(useSettingsStore.getState().currency)}`;
  }
  return formatCurrency(amount);
}

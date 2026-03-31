// ============================================================
// UTILIDADES DE FORMATO
// ============================================================

/**
 * Formatea un numero como moneda en euros.
 * Ej: 1250.5 -> "1.250,50 €"
 */
export function formatCurrency(amount: number, currency = 'EUR', locale = 'es-ES'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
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
  return `${price.toFixed(3).replace('.', ',')} €/L`;
}

/**
 * Convierte un importe a formato compacto para espacios reducidos.
 * Ej: 1250 -> "1,25k €" | 45 -> "45,00 €"
 */
export function formatCompact(amount: number): string {
  if (amount >= 1000) {
    return `${(amount / 1000).toFixed(2).replace('.', ',')}k €`;
  }
  return formatCurrency(amount);
}

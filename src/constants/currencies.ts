export type CurrencyCode =
  | 'EUR' | 'USD' | 'GBP' | 'CHF' | 'MXN' | 'ARS' | 'COP' | 'CLP' | 'PEN' | 'BRL' | 'JPY';

export const CURRENCIES: { code: CurrencyCode; name: string }[] = [
  { code: 'EUR', name: 'Euro' },
  { code: 'USD', name: 'Dólar estadounidense' },
  { code: 'GBP', name: 'Libra esterlina' },
  { code: 'CHF', name: 'Franco suizo' },
  { code: 'MXN', name: 'Peso mexicano' },
  { code: 'ARS', name: 'Peso argentino' },
  { code: 'COP', name: 'Peso colombiano' },
  { code: 'CLP', name: 'Peso chileno' },
  { code: 'PEN', name: 'Sol peruano' },
  { code: 'BRL', name: 'Real brasileño' },
  { code: 'JPY', name: 'Yen japonés' },
];

const symbolCache = new Map<string, string>();

// Simbolo corto de la moneda (cacheado; si no se obtiene, el codigo)
export function currencySymbol(code: string): string {
  const cached = symbolCache.get(code);
  if (cached) return cached;
  let result = code;
  for (const display of ['narrowSymbol', 'symbol'] as const) {
    try {
      const parts = new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: code,
        currencyDisplay: display,
      }).formatToParts(0);
      result = parts.find((p) => p.type === 'currency')?.value ?? code;
      break;
    } catch {
      // probar siguiente modo
    }
  }
  symbolCache.set(code, result);
  return result;
}

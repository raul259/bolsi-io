import { Expense } from '../types';
import { format, getDaysInMonth, getDate, subMonths } from 'date-fns';

// ============================================================
// CALCULOS Y PREDICCIONES
// ============================================================

/**
 * Calcula la proyeccion de gasto al cierre del mes.
 *
 * Solo se extrapola el gasto VARIABLE (gasto diario promedio * dias
 * restantes) — el gasto recurrente/fijo (alquiler, seguro, suscripciones...)
 * ya se conoce integro para el mes y se suma tal cual, sin re-proyectarlo.
 * Si no se separaran, un gasto fijo grande pagado el dia 1 (ej. alquiler)
 * inflaria el promedio diario como si fuera a repetirse cada dia del mes,
 * disparando la proyeccion a cifras absurdas.
 *
 * Formula: fijos + (variables / dias transcurridos) * dias del mes.
 * Con menos de MIN_PROJECTION_DAYS dias la estimacion no es fiable.
 */
export const MIN_PROJECTION_DAYS = 3;
export function projectMonthEnd(
  recurringTotal: number,
  variableTotal: number,
  month: string,
  today: Date = new Date()
): {
  projected: number;
  dailyAverage: number;
  daysRemaining: number;
  daysPassed: number;
} {
  const [year, m] = month.split('-').map(Number);
  const daysInMonth = getDaysInMonth(new Date(year, m - 1, 1));
  const daysPassed = Math.max(getDate(today), 1);
  const daysRemaining = daysInMonth - daysPassed;

  const dailyAverage = daysPassed > 0 ? variableTotal / daysPassed : 0;
  const projected = recurringTotal + variableTotal + dailyAverage * daysRemaining;

  return { projected, dailyAverage, daysRemaining, daysPassed };
}

/**
 * Calcula el porcentaje de cambio entre dos meses.
 * Positivo = gasto subio, Negativo = gasto bajo.
 */
export function monthOverMonthChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

/**
 * Agrupa los gastos por semana del mes.
 * Devuelve array de { week: string, total: number }
 */
export function groupByWeek(
  expenses: Expense[]
): { week: string; total: number }[] {
  const weeks: Record<string, number> = {
    'Semana 1': 0,
    'Semana 2': 0,
    'Semana 3': 0,
    'Semana 4': 0,
  };

  for (const e of expenses) {
    const day = parseInt(e.date.split('-')[2]);
    const weekKey =
      day <= 7
        ? 'Semana 1'
        : day <= 14
        ? 'Semana 2'
        : day <= 21
        ? 'Semana 3'
        : 'Semana 4';
    weeks[weekKey] += e.amount;
  }

  return Object.entries(weeks).map(([week, total]) => ({ week, total }));
}

/**
 * Calcula la media mensual de gasto para una categoria
 * basandose en los ultimos N meses.
 */
export function categoryMonthlyAverage(
  categoryExpenses: Expense[],
  months: number = 3
): number {
  if (categoryExpenses.length === 0) return 0;

  const today = new Date();
  let total = 0;
  let monthsWithData = 0;

  for (let i = 1; i <= months; i++) {
    const d = subMonths(today, i);
    const m = format(d, 'yyyy-MM');
    const monthTotal = categoryExpenses
      .filter((e) => e.date.startsWith(m))
      .reduce((s, e) => s + e.amount, 0);

    if (monthTotal > 0) {
      total += monthTotal;
      monthsWithData++;
    }
  }

  return monthsWithData > 0 ? total / monthsWithData : 0;
}

/**
 * Calcula el consumo medio de combustible en L/100km.
 * Requiere al menos 2 repostajes con km registrado.
 */
export function fuelConsumption(
  refuels: Array<{ km: number; liters: number }>
): number | null {
  if (refuels.length < 2) return null;

  const sorted = [...refuels].sort((a, b) => a.km - b.km);
  const totalKm = sorted[sorted.length - 1].km - sorted[0].km;
  const totalLiters = sorted.slice(1).reduce((s, r) => s + r.liters, 0);

  if (totalKm === 0) return null;
  return (totalLiters / totalKm) * 100;
}

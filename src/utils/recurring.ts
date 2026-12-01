import { format, subMonths } from 'date-fns';
import { RecurrenceType } from '../types';

interface RecurringItem {
  id: string;
  date: string;
  amount: number;
  categoryId: string;
  description: string;
  isRecurring: boolean;
  recurrence: RecurrenceType;
}

/** "2026-03" -> Date local del dia 1 (new Date("2026-03-01") seria UTC). */
function monthStart(month: string): Date {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1);
}

/** Id de la serie: el id original sin el sufijo "@yyyy-MM" de las copias. */
function seriesId(id: string): string {
  const at = id.indexOf('@');
  return at === -1 ? id : id.slice(0, at);
}

function sameMovement(a: RecurringItem, b: RecurringItem): boolean {
  return a.categoryId === b.categoryId && a.description === b.description && a.amount === b.amount;
}

/**
 * Calcula las copias de los movimientos recurrentes que faltan en `month`.
 *
 * - Mensual/semanal: se copia el del mes anterior. Anual: el de hace 12 meses
 *   (antes los anuales se copiaban cada mes).
 * - El id de la copia es determinista (`<serie>@<mes>`): si los dos moviles
 *   de un hogar generan el mes a la vez, producen el MISMO documento en vez
 *   de duplicarlo.
 * - Se omite si el mes ya tiene ese id o un recurrente identico (cubre las
 *   copias creadas por versiones anteriores con id aleatorio).
 */
export function missingRecurringCopies<T extends RecurringItem>(items: T[], month: string): T[] {
  const start = monthStart(month);
  const prevMonth = format(subMonths(start, 1), 'yyyy-MM');
  const prevYear = format(subMonths(start, 12), 'yyyy-MM');

  const existingIds = new Set(items.map((i) => i.id));
  const inTarget = items.filter((i) => i.isRecurring && i.date.startsWith(month));

  const copies: T[] = [];
  for (const item of items) {
    if (!item.isRecurring) continue;
    const source = item.recurrence === 'anual' ? prevYear : prevMonth;
    if (!item.date.startsWith(source)) continue;

    const id = `${seriesId(item.id)}@${month}`;
    if (existingIds.has(id) || inTarget.some((t) => sameMovement(t, item))) continue;

    const copy = { ...item, id, date: `${month}-01` };
    copies.push(copy);
    existingIds.add(id);
    inTarget.push(copy);
  }
  return copies;
}

import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export const WEEKDAY_INITIALS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Mes abreviado con inicial en mayuscula ('Oct') o solo la inicial ('O')
export function monthLabel(date: Date, compact: boolean): string {
  const abbr = format(date, 'MMM', { locale: es }).replace('.', '');
  const cap = abbr.charAt(0).toUpperCase() + abbr.slice(1);
  return compact ? cap.charAt(0) : cap;
}

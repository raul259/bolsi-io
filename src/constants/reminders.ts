// Frecuencia del recordatorio de gastos (solo de dia, nunca de noche)
export type ExpenseReminderFrequency = 'cada4h' | 'cada2h' | 'cada3h' | 'tres' | 'una';

export const REMINDER_HOURS: Record<ExpenseReminderFrequency, number[]> = {
  cada4h: [6, 10, 14, 18, 22],
  cada2h: [10, 12, 14, 16, 18, 20, 22],
  cada3h: [10, 13, 16, 19, 22],
  tres: [13, 17, 21],
  una: [21],
};

export const REMINDER_OPTIONS: { value: ExpenseReminderFrequency; label: string }[] = [
  { value: 'cada4h', label: 'Cada 4 horas (6:00–22:00)' },
  { value: 'cada2h', label: 'Cada 2 horas (10:00–22:00)' },
  { value: 'cada3h', label: 'Cada 3 horas (10:00–22:00)' },
  { value: 'tres', label: '3 veces al día (13:00, 17:00, 21:00)' },
  { value: 'una', label: '1 vez al día (21:00)' },
];

export function reminderLabel(f: ExpenseReminderFrequency): string {
  return REMINDER_OPTIONS.find((o) => o.value === f)?.label ?? '';
}

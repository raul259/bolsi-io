import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatCurrency } from './formatters';

const EXPENSE_REMINDER_ID = 'expense-reminder';

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function scheduleExpenseReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(EXPENSE_REMINDER_ID).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: EXPENSE_REMINDER_ID,
    content: {
      title: '📝 ¿Has anotado tus gastos?',
      body: 'No te olvides de anotar si has realizado algún gasto',
      sound: true,
    },
    trigger: { seconds: 5 * 60 * 60, repeats: true } as Notifications.TimeIntervalTriggerInput,
  });
}

export async function cancelExpenseReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(EXPENSE_REMINDER_ID).catch(() => {});
}

export async function sendBudgetAlert(
  categoryName: string,
  percent: number,
  spent: number,
  budget: number
): Promise<void> {
  if (Platform.OS === 'web') return;
  const isOver = percent >= 100;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: isOver ? '🚨 Presupuesto superado' : '⚠️ Presupuesto al límite',
      body: isOver
        ? `${categoryName}: has gastado ${formatCurrency(spent)} de ${formatCurrency(budget)} (${Math.round(percent)}%)`
        : `${categoryName}: llevas el ${Math.round(percent)}% del presupuesto (${formatCurrency(spent)} de ${formatCurrency(budget)})`,
      sound: true,
      data: { categoryName, percent, spent, budget },
    },
    trigger: null,
  });
}

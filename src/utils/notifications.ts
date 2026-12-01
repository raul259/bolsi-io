import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatCurrency } from './formatters';
import { logger } from './logger';

const EXPENSE_REMINDER_ID = 'expense-reminder';
const DEFAULT_CHANNEL_ID = 'default';

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    // Sin un canal explicito, Android puede asignar uno con importancia baja
    // que no muestra alertas visibles/con sonido aunque el permiso este concedido.
    await Notifications.setNotificationChannelAsync(DEFAULT_CHANNEL_ID, {
      name: 'Recordatorios y alertas',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    }).catch((e) => logger.warn(`[Notif] setNotificationChannelAsync: ${e?.message ?? e}`, 'notifications'));
  }
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function scheduleExpenseReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(EXPENSE_REMINDER_ID).catch(() => {});
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: EXPENSE_REMINDER_ID,
      content: {
        title: '📝 ¿Has anotado tus gastos?',
        body: 'No te olvides de anotar si has realizado algún gasto',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 60 * 60,
        repeats: true,
        channelId: DEFAULT_CHANNEL_ID,
      },
    });
  } catch (e: any) {
    logger.error('[Notif] scheduleExpenseReminder failed', e instanceof Error ? e : new Error(String(e)), 'notifications');
  }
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
  try {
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
  } catch (e: any) {
    logger.error('[Notif] sendBudgetAlert failed', e instanceof Error ? e : new Error(String(e)), 'notifications');
  }
}

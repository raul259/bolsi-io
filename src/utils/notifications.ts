import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatCurrency } from './formatters';
import { logger } from './logger';
import { showToast } from '../components/AppToast';
import { ExpenseReminderFrequency, REMINDER_HOURS } from '../constants/reminders';

const EXPENSE_REMINDER_ID = 'expense-reminder';
// Canal nuevo: Android no deja cambiar la importancia de un canal ya creado
const CHANNEL_ID = 'bolsi-alerts';
const OLD_CHANNEL_ID = 'default';

let channelPromise: Promise<void> | null = null;

/** Crea el canal de alta importancia (una vez) y borra el antiguo. Solo Android. */
export function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  if (!channelPromise) {
    channelPromise = (async () => {
      try {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Recordatorios y alertas',
          importance: Notifications.AndroidImportance.MAX,
          sound: 'default',
          vibrationPattern: [0, 250, 250, 250],
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
        try {
          await Notifications.deleteNotificationChannelAsync(OLD_CHANNEL_ID);
        } catch {
          // el canal viejo puede no existir
        }
      } catch (e: any) {
        channelPromise = null; // reintentar en la siguiente llamada
        logger.warn(`[Notif] setNotificationChannelAsync: ${e?.message ?? e}`, 'notifications');
      }
    })();
  }
  return channelPromise;
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureAndroidChannel();
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/** Estado actual del permiso del sistema (sin pedirlo). */
export async function getNotificationPermissionGranted(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function reminderBody(hour: number): string {
  if (hour === 0) return 'Antes de dormir: ¿te falta anotar algún gasto de hoy?';
  if (hour < 12) return '¿Algún gasto esta mañana?';
  if (hour < 16) return '¿Has pagado la comida o algo en el súper?';
  if (hour < 20) return '¿Algún gasto esta tarde?';
  return 'Repasa el día: ¿te falta anotar algo?';
}

async function cancelAllExpenseReminders(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(EXPENSE_REMINDER_ID))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {}))
  );
}

/**
 * Un recordatorio DAILY por cada hora de la frecuencia elegida (ids
 * expense-reminder-HH). Idempotente: si lo programado ya coincide exactamente
 * no hace nada; si no (otra frecuencia o el id antiguo de 1 hora), lo sustituye.
 */
export async function scheduleExpenseReminder(frequency: ExpenseReminderFrequency): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await ensureAndroidChannel();
    const hours = REMINDER_HOURS[frequency] ?? REMINDER_HOURS.cada4h;
    const expected = new Map(hours.map((h) => [`${EXPENSE_REMINDER_ID}-${pad2(h)}`, h]));
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const current = scheduled.filter((n) => n.identifier.startsWith(EXPENSE_REMINDER_ID));
    const same =
      current.length === expected.size &&
      current.every((n) => {
        const h = expected.get(n.identifier);
        const t: any = n.trigger;
        return h !== undefined && t?.type === 'daily' && t.hour === h && t.minute === 0;
      });
    if (same) return;
    await cancelAllExpenseReminders();
    for (const [identifier, hour] of expected) {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: { title: '📝 ¿Has anotado tus gastos?', body: reminderBody(hour), sound: true },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute: 0,
          channelId: CHANNEL_ID,
        },
      });
    }
  } catch (e: any) {
    logger.error('[Notif] scheduleExpenseReminder failed', e instanceof Error ? e : new Error(String(e)), 'notifications');
  }
}

export type TestNotificationResult = 'ok' | 'denied';

/**
 * Notificacion de prueba a los 5 segundos. En nativo sale con la app cerrada;
 * en web solo con la pagina abierta (Notification del navegador).
 */
export async function sendTestNotification(): Promise<TestNotificationResult> {
  if (Platform.OS === 'web') {
    let status = webNotificationStatus();
    if (status === 'default') status = await requestWebNotificationPermission();
    if (status !== 'granted') return 'denied';
    setTimeout(() => {
      try {
        new Notification('Bolsi.io', { body: 'Las notificaciones funcionan ✅', icon: '/apple-touch-icon.png' });
      } catch {
        showToast('Las notificaciones funcionan ✅', 'info');
      }
    }, 5000);
    return 'ok';
  }
  await ensureAndroidChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Las notificaciones funcionan ✅', body: 'Bolsi.io', sound: true },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      repeats: false,
      channelId: CHANNEL_ID,
    },
  });
  return 'ok';
}

export async function cancelExpenseReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  await cancelAllExpenseReminders().catch(() => {});
}

export type WebNotificationStatus = 'granted' | 'denied' | 'default' | 'unsupported';

// Estado del permiso de notificaciones del navegador
export function webNotificationStatus(): WebNotificationStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission as WebNotificationStatus;
}

export async function requestWebNotificationPermission(): Promise<WebNotificationStatus> {
  if (webNotificationStatus() === 'unsupported') return 'unsupported';
  try {
    await Notification.requestPermission();
  } catch {
    // algunos navegadores antiguos no devuelven promesa o lanzan
  }
  return webNotificationStatus();
}

export async function sendBudgetAlert(
  categoryName: string,
  percent: number,
  spent: number,
  budget: number
): Promise<void> {
  const isOver = percent >= 100;
  if (Platform.OS === 'web') {
    const title = isOver ? 'Presupuesto superado' : 'Presupuesto al límite';
    const body = isOver
      ? `${categoryName}: has gastado ${formatCurrency(spent)} de ${formatCurrency(budget)} (${Math.round(percent)}%)`
      : `${categoryName}: llevas el ${Math.round(percent)}% del presupuesto (${formatCurrency(spent)} de ${formatCurrency(budget)})`;
    if (webNotificationStatus() === 'granted') {
      try {
        // tag unico por categoria, umbral y mes para no duplicar avisos
        const tag = `budget-${categoryName}-${isOver ? 'over' : 'alert'}-${new Date().toISOString().slice(0, 7)}`;
        new Notification(title, { body, icon: '/apple-touch-icon.png', tag });
        return;
      } catch {
        // el constructor lanza en algunos navegadores moviles: cae al toast
      }
    }
    showToast(`${title}: ${body}`, 'info');
    return;
  }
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
      // Inmediata, pero en el canal de importancia alta: con `trigger: null`
      // Android la enviaria a un canal por defecto que puede no mostrarla
      // como aviso emergente.
      trigger: { channelId: CHANNEL_ID },
    });
  } catch (e: any) {
    logger.error('[Notif] sendBudgetAlert failed', e instanceof Error ? e : new Error(String(e)), 'notifications');
  }
}

// ============================================================
// RECORDATORIOS DE VEHICULO (ITV y renovacion del seguro)
// ============================================================

const VEHICLE_PREFIX = 'vehicle-';
const REMINDER_HOUR = 10;
/** Dias de antelacion con los que se avisa (0 = el mismo dia). */
const VEHICLE_REMINDER_OFFSETS = [7, 0];

interface VehicleDates {
  id: string;
  name: string;
  itv?: string;
  insuranceRenewal?: string;
}

// Firma de lo ultimo programado: el sondeo del hogar reescribe la lista de
// vehiculos cada 20 s y no queremos reprogramar si las fechas no cambian.
let lastVehicleSignature: string | null = null;

async function cancelVehicleReminders(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(VEHICLE_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {}))
  );
}

/** "2026-03-15" -> Date local a las REMINDER_HOUR, `daysBefore` dias antes. */
function reminderDate(isoDate: string, daysBefore: number): Date | null {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d - daysBefore, REMINDER_HOUR, 0, 0);
}

/**
 * Programa (o cancela, si `enabled` es false) los avisos de ITV y seguro de
 * todos los vehiculos: 7 dias antes y el mismo dia, a las 10:00. Sustituye
 * siempre los anteriores, asi que se puede llamar cada vez que cambien.
 */
export function syncVehicleReminders(vehicles: VehicleDates[], enabled: boolean): Promise<void> {
  // En serie: dos llamadas solapadas podrian mezclar cancelaciones y altas.
  vehicleChain = vehicleChain.then(() => doSyncVehicleReminders(vehicles, enabled));
  return vehicleChain;
}

let vehicleChain: Promise<void> = Promise.resolve();

async function doSyncVehicleReminders(vehicles: VehicleDates[], enabled: boolean): Promise<void> {
  if (Platform.OS === 'web') return;
  const signature = enabled
    ? JSON.stringify(vehicles.map((v) => [v.id, v.name, v.itv ?? '', v.insuranceRenewal ?? '']))
    : 'off';
  if (signature === lastVehicleSignature) return;
  lastVehicleSignature = signature;

  try {
    await ensureAndroidChannel();
    await cancelVehicleReminders();
    if (!enabled) return;

    const now = Date.now();
    for (const v of vehicles) {
      const items: Array<[string, string | undefined, string]> = [
        ['itv', v.itv, 'ITV'],
        ['seguro', v.insuranceRenewal, 'Renovacion del seguro'],
      ];
      for (const [type, iso, label] of items) {
        if (!iso) continue;
        for (const daysBefore of VEHICLE_REMINDER_OFFSETS) {
          const date = reminderDate(iso, daysBefore);
          if (!date || date.getTime() <= now) continue;
          await Notifications.scheduleNotificationAsync({
            identifier: `${VEHICLE_PREFIX}${v.id}-${type}-${daysBefore}`,
            content: {
              title: daysBefore === 0 ? `🚗 ${label} hoy` : `🚗 ${label} en ${daysBefore} dias`,
              body: `${v.name} · ${label}: ${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`,
              sound: true,
              data: { vehicleId: v.id, type },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date,
              channelId: CHANNEL_ID,
            },
          });
        }
      }
    }
  } catch (e: any) {
    lastVehicleSignature = null; // reintentar en el siguiente cambio
    logger.error('[Notif] syncVehicleReminders failed', e instanceof Error ? e : new Error(String(e)), 'notifications');
  }
}

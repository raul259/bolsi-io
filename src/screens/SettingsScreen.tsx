import React, { useMemo, useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Linking,
  AppState,
} from 'react-native';
import { appAlert } from '../components/AppAlert';
import Button from '../components/Button';
import { logger, ErrorLog } from '../utils/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  scheduleExpenseReminder,
  getNotificationPermissionGranted,
  sendTestNotification,
  cancelExpenseReminder,
  webNotificationStatus,
  requestWebNotificationPermission,
  WebNotificationStatus,
} from '../utils/notifications';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, NavigationProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useHouseholdStore } from '../store/householdStore';

import { SPACING, FONTS, BORDER_RADIUS, LABEL_TEXT, ColorScheme, font } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useBreakpoint, useContentWidthStyle } from '../hooks/useBreakpoint';
import { useThemeStore } from '../store/themeStore';
import { useSettingsStore } from '../store/settingsStore';
import { useExpenseStore } from '../store/expenseStore';
import { useBudgetStore } from '../store/budgetStore';
import { useVehicleStore } from '../store/vehicleStore';
import { useAccountStore } from '../store/accountStore';
import { showToast } from '../components/AppToast';
import { REMINDER_OPTIONS, reminderLabel, ExpenseReminderFrequency } from '../constants/reminders';
import { CURRENCIES, currencySymbol } from '../constants/currencies';
import MonthlyImportPanel from '../components/MonthlyImportPanel';
import ImportResultView, { ImportResult } from '../components/ImportResultView';
import { isFilePickerAvailable, pickSpreadsheetFile } from '../utils/filePicker';
import { fileToSheets, SheetCsv } from '../utils/spreadsheet';
import { formatCurrency } from '../utils/formatters';
import { Expense } from '../types';
import {
  detectFormat,
  parseMonthlyTables,
  parseExpenseRows,
  buildMonthlyExpenses,
  MonthlyTable,
  MonthlyImportConfig,
  Discard,
  splitDuplicates,
  tableSignature,
  templateFromConfig,
  initialMonthlyConfig,
} from '../utils/importParser';
import { shareText } from '../utils/shareText';

export default function SettingsScreen() {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const bp = useBreakpoint();
  const contentWidth = useContentWidthStyle();
  const formWidth = [contentWidth, bp !== 'phone' && { maxWidth: 640 }];
  const modalBoxStyle = bp === 'phone' ? undefined : { width: '100%' as const, maxWidth: 480, alignSelf: 'center' as const };
  const { isDark, toggleTheme } = useThemeStore();
  const { budgetAlertsEnabled, vehicleRemindersEnabled, expenseReminderEnabled, toggleBudgetAlerts, toggleVehicleReminders, toggleExpenseReminder, expenseReminderFrequency, setExpenseReminderFrequency, currency, setCurrency, importTemplates, saveImportTemplates, removeImportTemplate } = useSettingsStore();
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showFreqModal, setShowFreqModal] = useState(false);

  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { householdCode } = useHouseholdStore();
  const { expenses, batchAddExpenses, resetAll: resetExpenses } = useExpenseStore();
  const { budgets, resetAll: resetBudgets } = useBudgetStore();
  const { vehicles, resetAll: resetVehicles } = useVehicleStore();
  const accountEntries = useAccountStore((s) => s.entries);
  const isWeb = Platform.OS === 'web';
  const isAndroid = Platform.OS === 'android';
  const [webNotifStatus, setWebNotifStatus] = useState<WebNotificationStatus>('unsupported');
  useEffect(() => {
    if (isWeb) setWebNotifStatus(webNotificationStatus());
  }, [isWeb]);

  // Subtitulo de alertas de presupuesto en web segun el permiso del navegador
  const webBudgetSub = !budgetAlertsEnabled
    ? 'Desactivadas'
    : webNotifStatus === 'granted'
    ? 'Avisos del navegador activados'
    : webNotifStatus === 'default'
    ? 'Te pediremos permiso al activarla'
    : webNotifStatus === 'denied'
    ? 'Bloqueadas en el navegador · aviso dentro de la app'
    : 'Aviso dentro de la app';

  const handleToggleBudgetAlerts = useCallback(async (val: boolean) => {
    toggleBudgetAlerts();
    if (!isWeb || !val) return;
    const status = await requestWebNotificationPermission();
    setWebNotifStatus(status);
    if (status === 'denied' || status === 'unsupported') {
      showToast('El navegador bloquea las notificaciones. Verás el aviso dentro de la app.', 'info');
    }
  }, [toggleBudgetAlerts, isWeb]);

  const WEB_ONLY_ANDROID = 'Solo en la app de Android';

  // Permiso de notificaciones del sistema (solo nativo); se recomprueba al volver a la app
  const [notifGranted, setNotifGranted] = useState(true);
  useEffect(() => {
    if (isWeb) return;
    const check = () => getNotificationPermissionGranted().then(setNotifGranted);
    check();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') check(); });
    return () => sub.remove();
  }, [isWeb]);

  const handleTestNotification = async () => {
    try {
      const res = await sendTestNotification();
      if (isWeb) setWebNotifStatus(webNotificationStatus());
      if (res === 'denied') {
        showToast('El navegador tiene bloqueadas las notificaciones de esta web. Actívalas en el candado de la barra de direcciones.', 'info');
      } else {
        showToast(isWeb ? 'Espera 5 segundos' : 'Cierra la app y espera 5 segundos', 'info');
      }
    } catch {
      showToast('No se pudo programar la notificación', 'error');
    }
  };

  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [errorLogs, setErrorLogs] = useState<ErrorLog[]>([]);
  const [lastUpdateDate, setLastUpdateDate] = useState<string | null>(null);
  const resettingRef = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem('last-update-date').then((val) => setLastUpdateDate(val));
  }, []);

  const handleToggleExpenseReminder = useCallback(async (val: boolean) => {
    toggleExpenseReminder();
    if (val) {
      await scheduleExpenseReminder(expenseReminderFrequency).catch(() => {});
    } else {
      await cancelExpenseReminder().catch(() => {});
    }
  }, [toggleExpenseReminder]);

  const handleOpenLogs = useCallback(async () => {
    const logs = await logger.getLogs();
    setErrorLogs(logs);
    setShowLogsModal(true);
  }, []);

  const handleShareLogs = useCallback(async () => {
    const text = await logger.exportLogs();
    if (!text) { appAlert('Sin logs', 'No hay errores registrados.'); return; }
    const res = await shareText({ title: 'Bolsi.io - Logs de error', message: text, filename: 'bolsi-logs.txt' });
    if (res === 'downloaded') showToast('Logs descargados');
    else if (res === 'copied') showToast('Logs copiados al portapapeles');
    else if (res === 'failed') showToast('No se pudo exportar', 'error');
  }, []);

  const handleClearLogs = useCallback(() => {
    appAlert('Limpiar logs', '¿Eliminar todos los registros de error?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Limpiar',
        style: 'destructive',
        onPress: async () => {
          await logger.clearLogs();
          setErrorLogs([]);
        },
      },
    ]);
  }, []);
  const [importText, setImportText] = useState('');
  const [importPreview, setImportPreview] = useState<{ valid: number; invalid: number } | null>(null);
  const [monthlyTables, setMonthlyTables] = useState<MonthlyTable[]>([]);
  const [monthlyConfig, setMonthlyConfig] = useState<MonthlyImportConfig>({ day: 1, tables: [] });

  const handleExportCSV = async () => {
    if (expenses.length === 0) {
      appAlert('Sin datos', 'No hay gastos para exportar.');
      return;
    }
    const header = 'Fecha,Descripcion,Categoria,Importe,Recurrente\n';
    const rows = expenses
      .map((e) => `${e.date},"${e.description}",${e.categoryId},${e.amount.toFixed(2)},${e.isRecurring ? 'Si' : 'No'}`)
      .join('\n');
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const res = await shareText({
      title: 'Bolsi.io - Exportar datos',
      message: header + rows,
      filename: `bolsi-gastos-${day}.csv`,
      mimeType: 'text/csv',
    });
    if (res === 'downloaded') showToast('CSV descargado');
    else if (res === 'copied') showToast('CSV copiado al portapapeles');
    else if (res === 'failed') showToast('No se pudo exportar', 'error');
  };

  const handleResetData = () => {
    if (resettingRef.current) return;
    appAlert(
      'Borrar todos los datos',
      `Se eliminaran ${expenses.length} gastos, ${budgets.length} presupuestos, ${vehicles.length} vehiculos y ${accountEntries.length} movimientos del libro de cuentas. Esta accion no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar todo',
          style: 'destructive',
          onPress: () => {
            if (resettingRef.current) return;
            resettingRef.current = true;
            resetExpenses();
            resetBudgets();
            resetVehicles();
            useAccountStore.getState().resetAll();
            resettingRef.current = false;
            appAlert('Listo', 'Todos los datos han sido eliminados.');
          },
        },
      ]
    );
  };

  const pickerAvailable = useMemo(() => isFilePickerAvailable(), []);
  const [fileName, setFileName] = useState<string | null>(null);
  const [sheets, setSheets] = useState<SheetCsv[]>([]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [pasteOpen, setPasteOpen] = useState(!pickerAvailable);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const resetImport = () => {
    setImportText('');
    setImportPreview(null);
    setMonthlyTables([]);
    setMonthlyConfig({ day: 1, tables: [] });
    setFileName(null);
    setSheets([]);
    setSheetIndex(0);
    setPasteOpen(!pickerAvailable);
    setImportResult(null);
  };

  const closeImport = () => {
    setShowImportModal(false);
    resetImport();
  };

  const handleImportPreview = (text: string) => {
    setImportText(text);
    if (!text.trim()) {
      setImportPreview(null);
      setMonthlyTables([]);
      setMonthlyConfig({ day: 1, tables: [] });
      return;
    }
    if (detectFormat(text) === 'monthly') {
      const tables = parseMonthlyTables(text);
      setMonthlyTables(tables);
      setMonthlyConfig(initialMonthlyConfig(tables, importTemplates, new Date().getFullYear()));
      setImportPreview(null);
      return;
    }
    setMonthlyTables([]);
    const { valid, invalid } = parseExpenseRows(text);
    setImportPreview({ valid: valid.length, invalid });
  };

  const handlePickFile = async () => {
    const file = await pickSpreadsheetFile();
    if (!file) return;
    try {
      const found = fileToSheets(file.name, file.bytes);
      if (found.length === 0) {
        showToast('El archivo no tiene datos', 'error');
        return;
      }
      setFileName(file.name);
      setSheets(found);
      setSheetIndex(0);
      setPasteOpen(false);
      handleImportPreview(found[0].csv);
    } catch {
      showToast('No se pudo leer el archivo', 'error');
    }
  };

  const handleSelectSheet = (i: number) => {
    setSheetIndex(i);
    handleImportPreview(sheets[i].csv);
  };

  const monthlyBuild = useMemo(
    () => (monthlyTables.length > 0 ? buildMonthlyExpenses(monthlyTables, monthlyConfig) : null),
    [monthlyTables, monthlyConfig]
  );
  const isMonthly = monthlyTables.length > 0;
  const canImport = isMonthly ? !!monthlyBuild && monthlyBuild.expenses.length > 0 : !!importPreview && importPreview.valid > 0;
  const rememberedFlags = useMemo(
    () => monthlyTables.map((t) => !!importTemplates[tableSignature(t)]),
    [monthlyTables, importTemplates]
  );

  const handleImportConfirm = () => {
    let candidates: Omit<Expense, 'id'>[];
    let discarded: Discard[];
    let ignoredEmpty = 0;
    if (isMonthly && monthlyBuild) {
      candidates = monthlyBuild.expenses;
      discarded = monthlyBuild.discarded;
      ignoredEmpty = monthlyBuild.ignoredEmpty;
    } else {
      const parsed = parseExpenseRows(importText);
      candidates = parsed.valid;
      discarded = parsed.discarded;
    }
    const { unique, duplicates } = splitDuplicates(candidates, expenses);
    if (unique.length > 0) batchAddExpenses(unique);
    if (isMonthly && unique.length > 0) saveImportTemplates(templateFromConfig(monthlyTables, monthlyConfig));
    const fmtDate = (d: string) => d.split('-').reverse().join('/');
    const dupDiscards: Discard[] = duplicates.map((d) => ({
      label: `${fmtDate(d.date)} · ${d.description} · ${formatCurrency(d.amount)}`,
      reason: 'ya estaba en la app',
    }));
    setImportResult({
      added: unique.length,
      total: unique.reduce((sum, e) => sum + e.amount, 0),
      discarded: [...discarded, ...dupDiscards],
      ignoredEmpty,
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.header, ...formWidth]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={8}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.textSecondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Ajustes</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={[{ padding: SPACING.md }, ...formWidth]}>
        {/* Stats */}
        <View style={styles.statsCard}>
          <Text style={styles.statsTitle}>Resumen de datos</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="receipt-outline" size={22} color={COLORS.primary} />
              <Text style={styles.statValue}>{expenses.length}</Text>
              <Text style={styles.statLabel}>Gastos</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="wallet-outline" size={22} color={COLORS.primary} />
              <Text style={styles.statValue}>{budgets.length}</Text>
              <Text style={styles.statLabel}>Presupuestos</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="car-outline" size={22} color={COLORS.primary} />
              <Text style={styles.statValue}>{vehicles.length}</Text>
              <Text style={styles.statLabel}>Vehiculos</Text>
            </View>
          </View>
        </View>

        {/* Apariencia */}
        <Text style={styles.sectionTitle}>Apariencia</Text>
        <View style={styles.settingsGroup}>
          <View style={styles.settingsItem}>
            <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color={COLORS.textSecondary} />
            <Text style={styles.settingsLabel}>Modo oscuro</Text>
            <View style={{ flex: 1 }} />
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: COLORS.border, true: COLORS.primary + '80' }}
              thumbColor={isDark ? COLORS.primary : COLORS.textMuted}
            />
          </View>
          <TouchableOpacity
            style={[styles.settingsItem, { borderBottomWidth: 0 }]}
            onPress={() => setShowCurrencyModal(true)}
            accessibilityRole="button"
            accessibilityLabel="Cambiar moneda"
          >
            <Ionicons name="cash-outline" size={20} color={COLORS.textSecondary} />
            <Text style={styles.settingsLabel}>Moneda</Text>
            <View style={{ flex: 1 }} />
            <Text style={styles.settingsBadge}>{currency} · {currencySymbol(currency)}</Text>
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Datos */}
        <Text style={styles.sectionTitle}>Datos y privacidad</Text>
        <View style={styles.settingsGroup}>
          <TouchableOpacity style={styles.settingsItem} onPress={handleExportCSV}>
            <Ionicons name="cloud-download-outline" size={20} color={COLORS.textSecondary} />
            <Text style={styles.settingsLabel}>Exportar datos (CSV)</Text>
            <View style={{ flex: 1 }} />
            <Text style={styles.settingsBadge}>{expenses.length} gastos</Text>
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.settingsItem, { borderBottomWidth: 0 }]}
            onPress={() => setShowImportModal(true)}
          >
            <Ionicons name="cloud-upload-outline" size={20} color={COLORS.textSecondary} />
            <Text style={styles.settingsLabel}>Importar datos (CSV)</Text>
            <View style={{ flex: 1 }} />
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Notificaciones */}
        <Text style={styles.sectionTitle}>Notificaciones</Text>
        <View style={styles.settingsGroup}>
          <View style={styles.settingsItem}>
            <Ionicons name="notifications-outline" size={20} color={COLORS.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsLabel}>Alertas de presupuesto</Text>
              <Text style={styles.settingsSubLabel}>{isWeb ? webBudgetSub : 'Avisa al alcanzar el limite'}</Text>
            </View>
            <Switch
              value={budgetAlertsEnabled}
              onValueChange={handleToggleBudgetAlerts}
              trackColor={{ false: COLORS.border, true: COLORS.primary + '80' }}
              thumbColor={budgetAlertsEnabled ? COLORS.primary : COLORS.textMuted}
            />
          </View>
          <View style={[styles.settingsItem, isWeb && styles.settingsItemOff]}>
            <Ionicons name="car-outline" size={20} color={COLORS.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsLabel}>Recordatorios de vehiculo</Text>
              <Text style={styles.settingsSubLabel}>{isWeb ? WEB_ONLY_ANDROID : 'ITV y seguro: 7 dias antes y el mismo dia'}</Text>
            </View>
            <Switch
              disabled={isWeb}
              value={isWeb ? false : vehicleRemindersEnabled}
              onValueChange={toggleVehicleReminders}
              trackColor={{ false: COLORS.border, true: COLORS.primary + '80' }}
              thumbColor={!isWeb && vehicleRemindersEnabled ? COLORS.primary : COLORS.textMuted}
            />
          </View>
          <View style={[styles.settingsItem, isWeb && styles.settingsItemOff]}>
            <Ionicons name="time-outline" size={20} color={COLORS.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsLabel}>Recordatorio de gastos</Text>
              <Text style={styles.settingsSubLabel}>{isWeb ? WEB_ONLY_ANDROID : reminderLabel(expenseReminderFrequency)}</Text>
            </View>
            <Switch
              disabled={isWeb}
              value={isWeb ? false : expenseReminderEnabled}
              onValueChange={handleToggleExpenseReminder}
              trackColor={{ false: COLORS.border, true: COLORS.primary + '80' }}
              thumbColor={!isWeb && expenseReminderEnabled ? COLORS.primary : COLORS.textMuted}
            />
          </View>
          {!isWeb && expenseReminderEnabled && (
            <TouchableOpacity
              style={styles.settingsItem}
              onPress={() => setShowFreqModal(true)}
              accessibilityRole="button"
              accessibilityLabel="Cambiar la frecuencia del recordatorio de gastos"
            >
              <Ionicons name="repeat-outline" size={20} color={COLORS.textSecondary} />
              <Text style={styles.settingsLabel}>Frecuencia</Text>
              <View style={{ flex: 1 }} />
              <Text style={[styles.settingsBadge, { flexShrink: 1, textAlign: 'right' }]} numberOfLines={1}>
                {reminderLabel(expenseReminderFrequency).split(' (')[0]}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
          {(isAndroid || isWeb) && (
            <TouchableOpacity
              style={[styles.settingsItem, { borderBottomWidth: 0 }]}
              onPress={handleTestNotification}
              accessibilityRole="button"
              accessibilityLabel="Probar notificación"
            >
              <Ionicons name="paper-plane-outline" size={20} color={COLORS.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsLabel}>Probar notificación</Text>
                <Text style={styles.settingsSubLabel}>{isWeb ? 'Llega a los 5 segundos' : 'Llega a los 5 segundos, con la app cerrada'}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        {isWeb && (
          <Text style={styles.notifWebNote}>
            En la web los avisos solo llegan con la página abierta. Para recibirlos con todo cerrado, usa la app de Android.
          </Text>
        )}
        {!isWeb && !notifGranted && (
          <View style={styles.notifWarn}>
            <Ionicons name="warning-outline" size={16} color={COLORS.warning} />
            <Text style={styles.notifWarnText}>Las notificaciones están desactivadas en el sistema</Text>
            <TouchableOpacity
              onPress={() => Linking.openSettings().catch(() => {})}
              accessibilityRole="button"
              accessibilityLabel="Abrir ajustes del sistema"
              hitSlop={8}
            >
              <Text style={styles.notifWarnLink}>Abrir ajustes</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Hogar compartido */}
        <Text style={styles.sectionTitle}>Sincronización</Text>
        <View style={styles.settingsGroup}>
          <TouchableOpacity
            style={[styles.settingsItem, { borderBottomWidth: 0 }]}
            onPress={() => navigation.navigate('Household')}
          >
            <Ionicons name="home-outline" size={20} color={COLORS.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsLabel}>Hogar compartido</Text>
              <Text style={styles.settingsSubLabel}>
                {householdCode ? `Activo · ${householdCode}` : 'Comparte datos con tu pareja'}
              </Text>
            </View>
            {householdCode && (
              <View style={styles.syncActiveBadge}>
                <View style={styles.syncDot} />
                <Text style={styles.syncBadgeText}>En vivo</Text>
              </View>
            )}
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Acerca de */}
        <Text style={styles.sectionTitle}>Acerca de</Text>
        <View style={styles.settingsGroup}>
          <TouchableOpacity style={styles.settingsItem} onPress={() => setShowAboutModal(true)}>
            <Ionicons name="information-circle-outline" size={20} color={COLORS.textSecondary} />
            <Text style={styles.settingsLabel}>Acerca de Bolsi.io</Text>
            <View style={{ flex: 1 }} />
            <Text style={styles.settingsBadge}>v1.0.0</Text>
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.settingsItem}
            onPress={() => appAlert('Bolsi.io', 'Desarrollada con React Native + Expo\nControl de gastos personales con presupuestos, graficas y seguimiento de vehiculo.')}
          >
            <Ionicons name="code-slash-outline" size={20} color={COLORS.textSecondary} />
            <Text style={styles.settingsLabel}>Tecnologias</Text>
            <View style={{ flex: 1 }} />
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.settingsItem, { borderBottomWidth: 0 }]}
            onPress={handleOpenLogs}
          >
            <Ionicons name="bug-outline" size={20} color={COLORS.textSecondary} />
            <Text style={styles.settingsLabel}>Logs de error</Text>
            <View style={{ flex: 1 }} />
            <Text style={styles.settingsBadge}>{errorLogs.length > 0 ? `${errorLogs.length}` : ''}</Text>
            <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Zona peligrosa */}
        <Text style={styles.sectionTitle}>Zona peligrosa</Text>
        <View style={styles.settingsGroup}>
          <TouchableOpacity style={[styles.dangerItem, { borderBottomWidth: 0 }]} onPress={handleResetData} disabled={resettingRef.current}>
            <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
            <View style={{ flex: 1 }}>
              <Text style={styles.dangerText}>Borrar todos los datos</Text>
              <Text style={styles.dangerSubText}>Elimina gastos, presupuestos y vehiculos</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={COLORS.danger} />
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Modal Importar CSV */}
      <Modal visible={showImportModal} transparent animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.importSheet, modalBoxStyle]}>
            <View style={styles.importHeader}>
              <TouchableOpacity
                onPress={closeImport}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                hitSlop={8}
              >
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
              <Text style={styles.importTitle}>{importResult ? 'Resultado' : 'Importar datos'}</Text>
              {importResult ? <View style={{ width: 24 }} /> : (
              <TouchableOpacity
                onPress={handleImportConfirm}
                disabled={!canImport}
                accessibilityRole="button"
                accessibilityLabel="Importar"
              >
                <Text style={[
                  styles.importConfirmText,
                  !canImport && { opacity: 0.3 },
                ]}>
                  Importar
                </Text>
              </TouchableOpacity>
              )}
            </View>

            <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
              {importResult ? (
                <ImportResultView result={importResult} onClose={closeImport} />
              ) : (
              <>
              {pickerAvailable && (
                <View style={{ marginBottom: SPACING.md, gap: SPACING.sm }}>
                  <Button
                    title="Subir archivo (Excel o CSV)"
                    icon="cloud-upload-outline"
                    onPress={handlePickFile}
                  />
                  {fileName && (
                    <View style={styles.importFileRow}>
                      <Ionicons name="document-text-outline" size={16} color={COLORS.textSecondary} />
                      <Text style={styles.importFileName} numberOfLines={1}>{fileName}</Text>
                    </View>
                  )}
                  {sheets.length > 1 && (
                    <View style={styles.sheetRow}>
                      {sheets.map((sh, i) => (
                        <TouchableOpacity
                          key={sh.sheetName + i}
                          style={[styles.sheetChip, i === sheetIndex && styles.sheetChipActive]}
                          onPress={() => handleSelectSheet(i)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: i === sheetIndex }}
                          accessibilityLabel={`Hoja ${sh.sheetName}`}
                        >
                          <Text style={[styles.sheetChipText, i === sheetIndex && { color: COLORS.bg }]}>{sh.sheetName}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              )}
              <Text style={styles.importLabel}>Formato esperado</Text>
              <View style={styles.importFormatBox}>
                <Text style={styles.importFormatText}>
                  {'Columnas: Fecha · Descripcion · Categoria (id o nombre) · Importe · Recurrente\n\n'}
                  <Text style={{ color: COLORS.primary }}>{'App (coma):\n'}</Text>
                  {'2024-03-15,Mercadona,supermercado,45.50,No\n\n'}
                  <Text style={{ color: COLORS.info }}>{'Excel español (punto y coma):\n'}</Text>
                  {'15/03/2024;Mercadona;supermercado;45,50;No'}
                </Text>
              </View>
              <Text style={styles.importHint}>
                Se detecta automáticamente coma, punto y coma o tabulador. Fechas admitidas: yyyy-MM-dd, dd/MM/yyyy, dd-MM-yyyy. También se aceptan tablas por meses (una fila por mes y una columna por concepto) copiadas de Excel o Google Sheets.
              </Text>

              {pickerAvailable && (
                <TouchableOpacity
                  style={{ marginTop: SPACING.md }}
                  onPress={() => {
                    if (!pasteOpen) {
                      setFileName(null);
                      setSheets([]);
                    }
                    setPasteOpen(!pasteOpen);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Pegar el contenido en lugar de subir un archivo"
                >
                  <Text style={styles.importLink}>{pasteOpen ? 'Ocultar el cuadro de texto' : 'o pega el contenido'}</Text>
                </TouchableOpacity>
              )}
              {pasteOpen && (
              <>
              <Text style={[styles.importLabel, { marginTop: SPACING.md }]}>
                Pega aquí el contenido CSV
              </Text>
              <TextInput
                style={styles.importInput}
                value={importText}
                onChangeText={handleImportPreview}
                placeholder={'Fecha,Descripcion,Categoria,Importe,Recurrente\n...'}
                placeholderTextColor={COLORS.textMuted}
                multiline
                numberOfLines={8}
                textAlignVertical="top"
                autoCapitalize="none"
                autoCorrect={false}
              />
              </>
              )}

              {isMonthly && (
                <MonthlyImportPanel
                  tables={monthlyTables}
                  config={monthlyConfig}
                  onChange={setMonthlyConfig}
                  remembered={rememberedFlags}
                  onForget={(ti) => removeImportTemplate(tableSignature(monthlyTables[ti]))}
                />
              )}

              {!isMonthly && importPreview && (
                <View style={styles.importPreviewBox}>
                  <View style={styles.importPreviewRow}>
                    <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
                    <Text style={[styles.importPreviewText, { color: COLORS.success }]}>
                      {importPreview.valid} gasto{importPreview.valid !== 1 ? 's' : ''} válido{importPreview.valid !== 1 ? 's' : ''}
                    </Text>
                  </View>
                  {importPreview.invalid > 0 && (
                    <View style={styles.importPreviewRow}>
                      <Ionicons name="warning-outline" size={18} color={COLORS.warning} />
                      <Text style={[styles.importPreviewText, { color: COLORS.warning }]}>
                        {importPreview.invalid} línea{importPreview.invalid !== 1 ? 's' : ''} con error (se omitirán)
                      </Text>
                    </View>
                  )}
                </View>
              )}
              </>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Logs de error */}
      <Modal visible={showLogsModal} transparent={false} animationType="slide">
        <SafeAreaView style={styles.container} edges={['top']}>
         <View style={[{ flex: 1 }, modalBoxStyle]}>
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => setShowLogsModal(false)}
              accessibilityRole="button"
              accessibilityLabel="Volver"
              hitSlop={8}
            >
              <Ionicons name="arrow-back" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
            <Text style={styles.title}>Logs de error</Text>
            <View style={{ flexDirection: 'row', gap: SPACING.sm }}>
              <TouchableOpacity
                onPress={handleShareLogs}
                accessibilityRole="button"
                accessibilityLabel="Compartir logs"
                hitSlop={8}
              >
                <Ionicons name="share-outline" size={22} color={COLORS.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleClearLogs}
                accessibilityRole="button"
                accessibilityLabel="Borrar logs"
                hitSlop={8}
              >
                <Ionicons name="trash-outline" size={22} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          </View>
          <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
            {errorLogs.length === 0 ? (
              <View style={{ alignItems: 'center', marginTop: 60, gap: SPACING.sm }}>
                <Ionicons name="checkmark-circle-outline" size={48} color={COLORS.success} />
                <Text style={{ color: COLORS.textSecondary, fontSize: FONTS.sizes.md, ...font('regular') }}>Sin errores registrados</Text>
              </View>
            ) : (
              errorLogs.map((log) => (
                <View key={log.id} style={[styles.logEntry, { borderLeftColor: log.level === 'error' ? COLORS.danger : log.level === 'warn' ? COLORS.warning : COLORS.info }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={[styles.logLevel, { color: log.level === 'error' ? COLORS.danger : log.level === 'warn' ? COLORS.warning : COLORS.info }]}>
                      {log.level.toUpperCase()}{log.context ? ` · ${log.context}` : ''}
                    </Text>
                    <Text style={styles.logTime}>{new Date(log.timestamp).toLocaleString('es-ES')}</Text>
                  </View>
                  <Text style={styles.logMessage}>{log.message}</Text>
                  {log.stack && (
                    <Text style={styles.logStack} numberOfLines={4}>{log.stack}</Text>
                  )}
                </View>
              ))
            )}
            <View style={{ height: 40 }} />
          </ScrollView>
         </View>
        </SafeAreaView>
      </Modal>

      {/* Modal Moneda */}
      <Modal visible={showCurrencyModal} transparent animationType="fade" onRequestClose={() => setShowCurrencyModal(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowCurrencyModal(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.currencyBox}>
            <Text style={styles.currencyTitle}>Moneda</Text>
            <Text style={styles.currencyNote}>
              Solo cambia el símbolo y el formato. Los importes no se convierten.
            </Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {CURRENCIES.map((c) => {
                const selected = c.code === currency;
                return (
                  <TouchableOpacity
                    key={c.code}
                    style={styles.currencyRow}
                    onPress={() => {
                      setCurrency(c.code);
                      setShowCurrencyModal(false);
                      showToast(`Moneda cambiada a ${c.name}`, 'success');
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.currencyName}>{c.name}</Text>
                      <Text style={styles.currencyCode}>{c.code}</Text>
                    </View>
                    <Text style={styles.currencySym}>{currencySymbol(c.code)}</Text>
                    <View style={styles.currencyCheck}>
                      {selected && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Modal Frecuencia del recordatorio de gastos */}
      <Modal visible={showFreqModal} transparent animationType="fade" onRequestClose={() => setShowFreqModal(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowFreqModal(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.currencyBox}>
            <Text style={styles.currencyTitle}>Recordatorio de gastos</Text>
            <Text style={styles.currencyNote}>Solo avisa de día, nunca de noche.</Text>
            {REMINDER_OPTIONS.map((o) => {
              const selected = o.value === expenseReminderFrequency;
              return (
                <TouchableOpacity
                  key={o.value}
                  style={styles.currencyRow}
                  onPress={() => {
                    setExpenseReminderFrequency(o.value as ExpenseReminderFrequency);
                    setShowFreqModal(false);
                    if (expenseReminderEnabled) scheduleExpenseReminder(o.value).catch(() => {});
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.currencyName, { flex: 1 }]}>{o.label}</Text>
                  <View style={styles.currencyCheck}>
                    {selected && <Ionicons name="checkmark" size={18} color={COLORS.primary} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Modal Acerca de */}
      <Modal visible={showAboutModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, modalBoxStyle]}>
            <View style={styles.modalIconRow}>
              <View style={styles.appIconBox}>
                <Ionicons name="wallet" size={36} color={COLORS.bg} />
              </View>
            </View>
            <Text style={styles.appName}>Bolsi.io</Text>
            <Text style={styles.appVersion}>Version 1.0.0</Text>
            {lastUpdateDate ? (
              <Text style={styles.appLastUpdate}>
                Ultima actualizacion:{' '}
                {new Date(lastUpdateDate).toLocaleDateString('es-ES', {
                  day: '2-digit', month: 'short', year: 'numeric',
                  hour: '2-digit', minute: '2-digit',
                })}
              </Text>
            ) : null}
            <Text style={styles.appDesc}>
              App de control de gastos personales con presupuestos por categoria, graficas de evolucion y seguimiento de vehiculo.
            </Text>
            <View style={styles.modalStats}>
              <View style={styles.modalStat}>
                <Text style={styles.modalStatValue}>{expenses.length}</Text>
                <Text style={styles.modalStatLabel}>Gastos registrados</Text>
              </View>
              <View style={styles.modalStat}>
                <Text style={styles.modalStatValue}>{budgets.length}</Text>
                <Text style={styles.modalStatLabel}>Presupuestos activos</Text>
              </View>
            </View>
            <Button title="Cerrar" onPress={() => setShowAboutModal(false)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      gap: SPACING.sm,
    },
    title: { flex: 1, color: C.textPrimary, fontSize: FONTS.sizes.xl, ...font('heavy'), textAlign: 'center' },
    statsCard: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      borderColor: C.border,
      padding: SPACING.md,
      marginBottom: SPACING.lg,
    },
    statsTitle: { color: C.textSecondary, fontSize: FONTS.sizes.sm, marginBottom: SPACING.sm, ...font('regular') },
    statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
    statItem: { alignItems: 'center', gap: 4 },
    statValue: { color: C.textPrimary, fontSize: FONTS.sizes.xl, ...font('heavy'), fontVariant: ['tabular-nums'] },
    statLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    sectionTitle: {
      ...LABEL_TEXT,
      color: C.textSecondary,
      marginBottom: SPACING.xs,
      marginTop: SPACING.md,
    },
    settingsGroup: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      borderColor: C.border,
      overflow: 'hidden',
    },
    settingsItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: SPACING.sm + 4,
      gap: SPACING.sm,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
    },
    settingsItemOff: { opacity: 0.5 },
    settingsLabel: { color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('regular') },
    notifWebNote: { color: C.textMuted, fontSize: FONTS.sizes.xs, lineHeight: 16, marginTop: -SPACING.sm, marginBottom: SPACING.md, ...font('regular') },
    notifWarn: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SPACING.xs, marginTop: -SPACING.sm, marginBottom: SPACING.md },
    notifWarnText: { flex: 1, color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular') },
    notifWarnLink: { color: C.primary, fontSize: FONTS.sizes.xs, ...font('bold'), textDecorationLine: 'underline' },
    settingsSubLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, marginTop: 1, ...font('regular') },
    settingsBadge: { color: C.textMuted, fontSize: FONTS.sizes.sm, marginRight: 4, ...font('regular') },
    dangerItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: SPACING.sm + 4,
      gap: SPACING.sm,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
    },
    dangerText: { color: C.danger, fontSize: FONTS.sizes.md, ...font('semibold') },
    dangerSubText: { color: C.danger + 'AA', fontSize: FONTS.sizes.xs, marginTop: 1, ...font('regular') },
    importSheet: { flex: 1, backgroundColor: C.bg },
    importHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: SPACING.md,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
    },
    importFileRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    importFileName: { flex: 1, color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    sheetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
    sheetChip: {
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xs,
    },
    sheetChipActive: { backgroundColor: C.textPrimary, borderColor: C.textPrimary },
    sheetChipText: { color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular') },
    importLink: { color: C.primary, fontSize: FONTS.sizes.sm, ...font('semibold') },
    importTitle: { color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold') },
    importConfirmText: { color: C.primary, ...font('bold'), fontSize: FONTS.sizes.md },
    importLabel: {
      ...LABEL_TEXT,
      color: C.textSecondary,
      marginBottom: SPACING.xs,
    },
    importFormatBox: {
      backgroundColor: C.bgCardLight,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm,
      borderWidth: 1,
      borderColor: C.border,
    },
    importFormatText: {
      color: C.textMuted,
      fontSize: FONTS.sizes.xs,
      fontFamily: 'monospace',
      lineHeight: 18,
    },
    importHint: {
      color: C.textMuted,
      fontSize: FONTS.sizes.xs,
      marginTop: SPACING.xs,
      lineHeight: 16,
      ...font('regular'),
    },
    importInput: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm + 4,
      color: C.textPrimary,
      fontSize: FONTS.sizes.sm,
      borderWidth: 1,
      borderColor: C.border,
      minHeight: 160,
      lineHeight: 20,
      ...font('regular'),
    },
    importPreviewBox: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm + 4,
      marginTop: SPACING.md,
      gap: SPACING.xs,
      borderWidth: 1,
      borderColor: C.border,
    },
    importPreviewRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    importPreviewText: { fontSize: FONTS.sizes.sm, ...font('semibold') },
    modalOverlay: {
      flex: 1,
      backgroundColor: C.overlay,
      justifyContent: 'center',
      padding: SPACING.lg,
    },
    modalBox: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      borderColor: C.border,
      padding: SPACING.lg,
      alignItems: 'center',
    },
    currencyBox: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      borderColor: C.border,
      padding: SPACING.lg,
      width: '100%',
      maxWidth: 420,
      maxHeight: '85%',
      alignSelf: 'center',
    },
    currencyTitle: { color: C.textPrimary, fontSize: FONTS.sizes.xl, ...font('heavy'), marginBottom: SPACING.xs },
    currencyNote: { color: C.textSecondary, fontSize: FONTS.sizes.sm, lineHeight: 20, marginBottom: SPACING.md, ...font('regular') },
    currencyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: SPACING.sm,
      gap: SPACING.sm,
      borderTopWidth: 1,
      borderTopColor: C.border,
    },
    currencyName: { color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('regular') },
    currencyCode: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    currencySym: { color: C.textSecondary, fontSize: FONTS.sizes.md, ...font('semibold') },
    currencyCheck: { width: 20, alignItems: 'center' },
    modalIconRow: { marginBottom: SPACING.sm },
    appIconBox: {
      width: 72,
      height: 72,
      borderRadius: BORDER_RADIUS.md,
      backgroundColor: C.textPrimary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    appName: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, ...font('heavy'), marginBottom: 2 },
    appVersion: { color: C.textMuted, fontSize: FONTS.sizes.sm, marginBottom: SPACING.xs, ...font('regular') },
    appLastUpdate: { color: C.textMuted, fontSize: FONTS.sizes.xs, marginBottom: SPACING.md, opacity: 0.7, ...font('regular') },
    appDesc: { color: C.textSecondary, fontSize: FONTS.sizes.sm, textAlign: 'center', lineHeight: 20, marginBottom: SPACING.md, ...font('regular') },
    modalStats: { flexDirection: 'row', gap: SPACING.lg, marginBottom: SPACING.lg },
    modalStat: { alignItems: 'center' },
    modalStatValue: { color: C.primary, fontSize: FONTS.sizes.xxl, ...font('heavy'), fontVariant: ['tabular-nums'] },
    modalStatLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    syncActiveBadge: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: C.success + '22', borderRadius: BORDER_RADIUS.sm,
      paddingHorizontal: SPACING.sm, paddingVertical: 3, marginRight: 4,
    },
    syncDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.success },
    syncBadgeText: { color: C.success, fontSize: FONTS.sizes.xs, ...font('bold') },
    logEntry: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      borderColor: C.border,
      padding: SPACING.sm + 2,
      marginBottom: SPACING.sm,
      borderLeftWidth: 3,
    },
    logLevel: { fontSize: FONTS.sizes.xs, ...font('bold') },
    logTime: { fontSize: FONTS.sizes.xs, color: C.textMuted, ...font('regular') },
    logMessage: { color: C.textPrimary, fontSize: FONTS.sizes.sm, marginTop: 2, ...font('regular') },
    logStack: { color: C.textMuted, fontSize: FONTS.sizes.xs, fontFamily: 'monospace', marginTop: 4, lineHeight: 14 },
  });
}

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
} from 'react-native';
import { appAlert } from '../components/AppAlert';
import Button from '../components/Button';
import { logger, ErrorLog } from '../utils/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  scheduleExpenseReminder,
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
import { CURRENCIES, currencySymbol } from '../constants/currencies';
import { shareText } from '../utils/shareText';

export default function SettingsScreen() {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const bp = useBreakpoint();
  const contentWidth = useContentWidthStyle();
  const formWidth = [contentWidth, bp !== 'phone' && { maxWidth: 640 }];
  const modalBoxStyle = bp === 'phone' ? undefined : { width: '100%' as const, maxWidth: 480, alignSelf: 'center' as const };
  const { isDark, toggleTheme } = useThemeStore();
  const { budgetAlertsEnabled, vehicleRemindersEnabled, expenseReminderEnabled, toggleBudgetAlerts, toggleVehicleReminders, toggleExpenseReminder, currency, setCurrency } = useSettingsStore();
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);

  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { householdCode } = useHouseholdStore();
  const { expenses, batchAddExpenses, resetAll: resetExpenses } = useExpenseStore();
  const { budgets, resetAll: resetBudgets } = useBudgetStore();
  const { vehicles, resetAll: resetVehicles } = useVehicleStore();
  const accountEntries = useAccountStore((s) => s.entries);
  const isWeb = Platform.OS === 'web';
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
      await scheduleExpenseReminder().catch(() => {});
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

  // Detecta el separador dominante de la primera línea (coma o punto y coma)
  const detectSeparator = (firstLine: string): ',' | ';' => {
    const commas = (firstLine.match(/,/g) || []).length;
    const semicolons = (firstLine.match(/;/g) || []).length;
    return semicolons >= commas ? ';' : ',';
  };

  const parseCSVLine = (line: string, sep: ',' | ';'): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === sep && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  // Normaliza fechas: acepta yyyy-MM-dd, dd/MM/yyyy, dd-MM-yyyy, MM/dd/yyyy
  const normalizeDate = (raw: string): string | null => {
    const s = raw.trim();
    // yyyy-MM-dd (formato ISO — exportación propia)
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    // dd/MM/yyyy o dd-MM-yyyy (Excel español)
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    // (Habia una rama MM/dd/yyyy, pero era inalcanzable: la regex dd/MM de
    // arriba ya captura cualquier "n/n/aaaa". Se interpreta siempre como dd/MM.)
    return null;
  };

  const parseLine = (line: string, sep: ',' | ';') => {
    const cols = parseCSVLine(line, sep);
    const date = normalizeDate(cols[0] ?? '');
    // Importe: acepta 1.250,50 (ES) y 1,250.50 (EN) y 45.50 y 45,50
    const rawAmount = (cols[3] ?? '').replace(/\s/g, '');
    const amount = parseFloat(
      rawAmount.includes(',') && rawAmount.includes('.')
        ? rawAmount.replace('.', '').replace(',', '.') // 1.250,50 → 1250.50
        : rawAmount.replace(',', '.')                   // 45,50 → 45.50
    );
    return { date, description: cols[1]?.trim() || '', categoryId: cols[2]?.trim() || '', amount, isRecurring: cols[4]?.toLowerCase().trim() === 'si', cols };
  };

  const handleImportPreview = (text: string) => {
    setImportText(text);
    const lines = text.trim().split('\n').filter((l) => l.trim());
    if (lines.length === 0) { setImportPreview(null); return; }
    const sep = detectSeparator(lines[0]);
    const dataLines = lines[0].toLowerCase().includes('fecha') || lines[0].toLowerCase().includes('date') ? lines.slice(1) : lines;
    let valid = 0;
    let invalid = 0;
    for (const line of dataLines) {
      const { date, categoryId, amount } = parseLine(line, sep);
      if (date && categoryId && !isNaN(amount) && amount > 0) {
        valid++;
      } else {
        invalid++;
      }
    }
    setImportPreview({ valid, invalid });
  };

  const handleImportConfirm = () => {
    const lines = importText.trim().split('\n').filter((l) => l.trim());
    if (lines.length === 0) return;
    const sep = detectSeparator(lines[0]);
    const dataLines = lines[0].toLowerCase().includes('fecha') || lines[0].toLowerCase().includes('date') ? lines.slice(1) : lines;
    const toImport: Omit<Parameters<typeof batchAddExpenses>[0][number], never>[] = [];
    for (const line of dataLines) {
      const { date, description, categoryId, amount, isRecurring } = parseLine(line, sep);
      if (date && categoryId && !isNaN(amount) && amount > 0) {
        toImport.push({
          date,
          description: description || categoryId,
          categoryId,
          amount,
          recurrence: isRecurring ? 'mensual' : 'ninguna',
          isRecurring,
        });
      }
    }
    if (toImport.length > 0) batchAddExpenses(toImport);
    setShowImportModal(false);
    setImportText('');
    setImportPreview(null);
    appAlert('Importación completada', `Se importaron ${toImport.length} gastos correctamente.`);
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
          <View style={[styles.settingsItem, { borderBottomWidth: 0 }, isWeb && styles.settingsItemOff]}>
            <Ionicons name="time-outline" size={20} color={COLORS.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsLabel}>Recordatorio de gastos</Text>
              <Text style={styles.settingsSubLabel}>{isWeb ? WEB_ONLY_ANDROID : 'Avisa solo si llevas 1h sin anotar un gasto'}</Text>
            </View>
            <Switch
              disabled={isWeb}
              value={isWeb ? false : expenseReminderEnabled}
              onValueChange={handleToggleExpenseReminder}
              trackColor={{ false: COLORS.border, true: COLORS.primary + '80' }}
              thumbColor={!isWeb && expenseReminderEnabled ? COLORS.primary : COLORS.textMuted}
            />
          </View>
        </View>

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
                onPress={() => { setShowImportModal(false); setImportText(''); setImportPreview(null); }}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                hitSlop={8}
              >
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
              <Text style={styles.importTitle}>Importar datos CSV</Text>
              <TouchableOpacity
                onPress={handleImportConfirm}
                disabled={!importPreview || importPreview.valid === 0}
              >
                <Text style={[
                  styles.importConfirmText,
                  (!importPreview || importPreview.valid === 0) && { opacity: 0.3 },
                ]}>
                  Importar
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
              <Text style={styles.importLabel}>Formato esperado</Text>
              <View style={styles.importFormatBox}>
                <Text style={styles.importFormatText}>
                  {'Columnas: Fecha · Descripcion · Categoria · Importe · Recurrente\n\n'}
                  <Text style={{ color: COLORS.primary }}>{'App (coma):\n'}</Text>
                  {'2024-03-15,Mercadona,supermercado,45.50,No\n\n'}
                  <Text style={{ color: COLORS.info }}>{'Excel español (punto y coma):\n'}</Text>
                  {'15/03/2024;Mercadona;supermercado;45,50;No'}
                </Text>
              </View>
              <Text style={styles.importHint}>
                Se detecta automáticamente coma o punto y coma. Fechas admitidas: yyyy-MM-dd, dd/MM/yyyy, dd-MM-yyyy.
              </Text>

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

              {importPreview && (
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

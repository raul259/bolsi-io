import React, { useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useExpenseStore } from '../store/expenseStore';
import { useBudgetStore } from '../store/budgetStore';
import { useVehicleStore } from '../store/vehicleStore';
import { formatCurrency, formatCompact } from '../utils/formatters';
import { projectMonthEnd } from '../utils/calculations';
import { getCategoryById } from '../constants/categories';
import BudgetProgress from '../components/BudgetProgress';
import VehicleAlertBanner from '../components/VehicleAlertBanner';
import ThemeToggle from '../components/ThemeToggle';

export default function HomeScreen() {
  const COLORS = useColors();
  const navigation = useNavigation<any>();
  const currentMonth = format(new Date(), 'yyyy-MM');
  const monthLabel = format(new Date(), 'MMMM yyyy', { locale: es });

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 14) return 'Buenos días';
    if (hour >= 14 && hour < 21) return 'Buenas tardes';
    return 'Buenas noches';
  }, []);

  const { expenses, getMonthSummary, getExpensesByMonth } = useExpenseStore();
  const { budgets, getBudgetsByMonth, getBudgetUsage } = useBudgetStore();
  const { vehicles, getActiveVehicle, getUpcomingAlerts } = useVehicleStore();

  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);

  const summary = useMemo(() => getMonthSummary(currentMonth), [currentMonth, expenses]);
  const recentExpenses = useMemo(
    () => getExpensesByMonth(currentMonth).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [currentMonth, expenses]
  );
  const monthExpenseCount = useMemo(
    () => expenses.filter((e) => e.date.startsWith(currentMonth)).length,
    [currentMonth, expenses]
  );
  const monthBudgets = useMemo(() => getBudgetsByMonth(currentMonth), [currentMonth, budgets]);
  const projection = useMemo(
    () => projectMonthEnd(summary.recurringTotal, summary.variableTotal, currentMonth),
    [summary.recurringTotal, summary.variableTotal, currentMonth]
  );

  const budgetAlerts = useMemo(() => {
    return monthBudgets
      .map((b) => {
        const usage = getBudgetUsage(b.categoryId, currentMonth, summary.byCategory[b.categoryId] ?? 0);
        if (!usage) return null;
        if (usage.percent < b.alertAt) return null;
        const category = getCategoryById(b.categoryId);
        return { budget: b, usage, categoryName: category?.name ?? b.categoryId, isOver: usage.isOver };
      })
      .filter(Boolean) as { budget: any; usage: any; categoryName: string; isOver: boolean }[];
  }, [monthBudgets, summary, expenses]);

  const activeVehicle = useMemo(() => getActiveVehicle(), [vehicles]);
  const vehicleAlerts = useMemo(
    () => (activeVehicle ? getUpcomingAlerts(activeVehicle.id) : []),
    [activeVehicle, vehicles]
  );

  const handleAddExpense = useCallback(() => {
    navigation.navigate('AddExpense', {});
  }, [navigation]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style={COLORS.textPrimary === '#FFFFFF' ? 'light' : 'dark'} />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{greeting}</Text>
          <Text style={styles.monthLabel}>{monthLabel}</Text>
        </View>
        <View style={styles.headerRight}>
          <ThemeToggle />
          <TouchableOpacity
            style={styles.settingsBtn}
            onPress={() => navigation.navigate('Settings')}
          >
            <Ionicons name="settings-outline" size={22} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Tarjeta resumen del mes */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Gasto total este mes</Text>
          <Text style={styles.summaryAmount}>
            {formatCurrency(summary.totalSpent)}
          </Text>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Ionicons name="repeat" size={14} color={COLORS.textSecondary} />
              <Text style={styles.summaryItemLabel}>Fijos</Text>
              <Text style={styles.summaryItemValue}>
                {formatCompact(summary.recurringTotal)}
              </Text>
            </View>
            <View style={styles.dividerV} />
            <View style={styles.summaryItem}>
              <Ionicons name="shuffle" size={14} color={COLORS.textSecondary} />
              <Text style={styles.summaryItemLabel}>Variables</Text>
              <Text style={styles.summaryItemValue}>
                {formatCompact(summary.variableTotal)}
              </Text>
            </View>
            <View style={styles.dividerV} />
            <View style={styles.summaryItem}>
              <Ionicons name="receipt-outline" size={14} color={COLORS.textSecondary} />
              <Text style={styles.summaryItemLabel}>Gastos</Text>
              <Text style={styles.summaryItemValue}>
                {monthExpenseCount}
              </Text>
            </View>
          </View>
        </View>

        {/* Alertas de presupuesto */}
        {budgetAlerts.length > 0 && (
          <View style={styles.budgetAlertsBox}>
            {budgetAlerts.map(({ budget, usage, categoryName, isOver }) => (
              <TouchableOpacity
                key={budget.id}
                style={[styles.budgetAlertRow, isOver ? styles.budgetAlertOver : styles.budgetAlertWarn]}
                onPress={() => navigation.navigate('Budget' as any)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={isOver ? 'alert-circle' : 'warning-outline'}
                  size={18}
                  color={isOver ? COLORS.danger : COLORS.warning}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.budgetAlertTitle, { color: isOver ? COLORS.danger : COLORS.warning }]}>
                    {isOver ? 'Presupuesto superado' : 'Presupuesto al límite'}
                  </Text>
                  <Text style={styles.budgetAlertDesc}>
                    {categoryName}: {formatCurrency(usage.spent)} / {formatCurrency(usage.budget)} ({Math.round(usage.percent)}%)
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Proyeccion de gasto */}
        {projection.daysRemaining > 0 && summary.totalSpent > 0 && (
          <View style={styles.projectionCard}>
            <View style={styles.projectionLeft}>
              <Ionicons name="trending-up-outline" size={18} color={COLORS.info} />
              <View>
                <Text style={styles.projectionLabel}>Proyección fin de mes</Text>
                <Text style={styles.projectionSub}>
                  {formatCompact(projection.dailyAverage)}/día · {projection.daysRemaining === 1 ? 'queda 1 día' : `quedan ${projection.daysRemaining} días`}
                </Text>
              </View>
            </View>
            <Text style={styles.projectionAmount}>{formatCurrency(projection.projected)}</Text>
          </View>
        )}

        {/* Alertas vehiculo */}
        {vehicleAlerts.length > 0 && (
          <VehicleAlertBanner alerts={vehicleAlerts} vehicleName={activeVehicle?.name ?? ''} />
        )}

        {/* Presupuestos del mes */}
        {monthBudgets.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Presupuestos</Text>
            {monthBudgets.map((budget) => {
              const spent = summary.byCategory[budget.categoryId] ?? 0;
              const category = getCategoryById(budget.categoryId);
              if (!category) return null;
              const usage = getBudgetUsage(budget.categoryId, currentMonth, spent);
              return usage ? (
                <BudgetProgress
                  key={budget.id}
                  category={category}
                  usage={usage}
                />
              ) : null;
            })}
          </View>
        )}

        {/* Gastos recientes */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Ultimos gastos</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Historial')}>
              <Text style={styles.seeAll}>Ver todos</Text>
            </TouchableOpacity>
          </View>
          {recentExpenses.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="receipt-outline" size={40} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>Sin gastos este mes</Text>
              <Text style={styles.emptySubtext}>
                Pulsa el boton + para añadir tu primer gasto
              </Text>
            </View>
          ) : (
            recentExpenses.map((expense) => {
              const cat = getCategoryById(expense.categoryId);
              return (
                <TouchableOpacity
                  key={expense.id}
                  style={styles.expenseRow}
                  onPress={() => navigation.navigate('AddExpense', { expenseId: expense.id })}
                  activeOpacity={0.7}
                >
                  <View style={[styles.expenseRowIcon, { backgroundColor: (cat?.color ?? '#888') + '22' }]}>
                    <Ionicons name={(cat?.icon ?? 'ellipsis-horizontal') as any} size={16} color={cat?.color ?? '#888'} />
                  </View>
                  <Text style={styles.expenseRowDesc} numberOfLines={1}>{expense.description}</Text>
                  <Text style={styles.expenseRowDate}>
                    {format(new Date(expense.date + 'T00:00:00'), 'd MMM', { locale: es })}
                  </Text>
                  <Text style={styles.expenseRowAmount}>-{formatCurrency(expense.amount)}</Text>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* FAB - Boton añadir gasto */}
      <TouchableOpacity style={styles.fab} onPress={handleAddExpense}>
        <Ionicons name="add" size={30} color="#fff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
    },
    greeting: { color: C.textSecondary, fontSize: FONTS.sizes.sm },
    monthLabel: {
      color: C.textPrimary,
      fontSize: FONTS.sizes.xl,
      fontWeight: '700',
      textTransform: 'capitalize',
    },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    settingsBtn: { padding: SPACING.sm },
    scroll: { paddingHorizontal: SPACING.md },
    summaryCard: {
      backgroundColor: C.primary,
      borderRadius: BORDER_RADIUS.xl,
      padding: SPACING.lg,
      marginBottom: SPACING.md,
    },
    summaryLabel: { color: 'rgba(255,255,255,0.7)', fontSize: FONTS.sizes.sm, marginBottom: 4 },
    summaryAmount: {
      color: '#fff',
      fontSize: FONTS.sizes.xxxl,
      fontWeight: '800',
      marginBottom: SPACING.md,
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: 'rgba(0,0,0,0.15)',
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm,
    },
    summaryItem: { flex: 1, alignItems: 'center', gap: 2 },
    summaryItemLabel: { color: 'rgba(255,255,255,0.65)', fontSize: FONTS.sizes.xs },
    summaryItemValue: { color: '#fff', fontSize: FONTS.sizes.sm, fontWeight: '700' },
    dividerV: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },
    section: { marginBottom: SPACING.lg },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.sm,
    },
    sectionTitle: {
      color: C.textPrimary,
      fontSize: FONTS.sizes.lg,
      fontWeight: '700',
      marginBottom: SPACING.sm,
    },
    seeAll: { color: C.primary, fontSize: FONTS.sizes.sm },
    emptyBox: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.lg,
      padding: SPACING.xl,
      alignItems: 'center',
      gap: SPACING.sm,
    },
    emptyText: { color: C.textSecondary, fontSize: FONTS.sizes.md, fontWeight: '600' },
    emptySubtext: { color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center' },
    expenseRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: SPACING.xs + 2,
      gap: SPACING.xs,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
    },
    expenseRowIcon: {
      width: 30,
      height: 30,
      borderRadius: BORDER_RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    expenseRowDesc: { flex: 1, color: C.textPrimary, fontSize: FONTS.sizes.sm, fontWeight: '500' },
    expenseRowDate: { color: C.textMuted, fontSize: FONTS.sizes.xs },
    expenseRowAmount: { color: C.danger, fontSize: FONTS.sizes.sm, fontWeight: '700', minWidth: 70, textAlign: 'right' },
    projectionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.lg,
      padding: SPACING.sm + 4,
      marginBottom: SPACING.md,
      borderWidth: 1,
      borderColor: C.info + '33',
    },
    projectionLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 },
    projectionLabel: { color: C.textPrimary, fontSize: FONTS.sizes.sm, fontWeight: '600' },
    projectionSub: { color: C.textMuted, fontSize: FONTS.sizes.xs, marginTop: 1 },
    projectionAmount: { color: C.info, fontSize: FONTS.sizes.md, fontWeight: '800' },
    fab: {
      position: 'absolute',
      bottom: 80,
      right: 24,
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: C.primary,
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: C.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.5,
      shadowRadius: 12,
      elevation: 8,
    },
    budgetAlertsBox: { gap: SPACING.xs, marginBottom: SPACING.sm },
    budgetAlertRow: {
      flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
      borderRadius: BORDER_RADIUS.lg, padding: SPACING.sm + 2,
      borderWidth: 1,
    },
    budgetAlertOver: { backgroundColor: C.danger + '12', borderColor: C.danger + '44' },
    budgetAlertWarn: { backgroundColor: C.warning + '12', borderColor: C.warning + '44' },
    budgetAlertTitle: { fontSize: FONTS.sizes.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
    budgetAlertDesc: { color: C.textSecondary, fontSize: FONTS.sizes.sm, marginTop: 1 },
  });
}

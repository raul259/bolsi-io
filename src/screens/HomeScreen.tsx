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

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, font, categoryTint } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useCurrency } from '../hooks/useCurrency';
import { useExpenseStore } from '../store/expenseStore';
import { useBudgetStore } from '../store/budgetStore';
import { useVehicleStore } from '../store/vehicleStore';
import { formatCurrency, formatCompact } from '../utils/formatters';
import { projectMonthEnd, MIN_PROJECTION_DAYS } from '../utils/calculations';
import { getCategoryById, budgetSpent, isGeneralBudget } from '../constants/categories';
import BudgetProgress from '../components/BudgetProgress';
import VehicleAlertBanner from '../components/VehicleAlertBanner';
import ThemeToggle from '../components/ThemeToggle';
import FloatingAddButton from '../components/FloatingAddButton';
import Button from '../components/Button';
import { useBreakpoint, useContentWidthStyle, Breakpoint } from '../hooks/useBreakpoint';

export default function HomeScreen() {
  const COLORS = useColors();
  useCurrency();
  const bp = useBreakpoint();
  const isDesktop = bp === 'desktop';
  const contentWidthStyle = useContentWidthStyle();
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

  const styles = useMemo(() => makeStyles(COLORS, bp), [COLORS, bp]);

  const summary = useMemo(() => getMonthSummary(currentMonth), [currentMonth, expenses]);
  const recentExpenses = useMemo(
    () => getExpensesByMonth(currentMonth).sort((a, b) => b.date.localeCompare(a.date)).slice(0, isDesktop ? 10 : 5),
    [currentMonth, expenses, isDesktop]
  );
  const monthExpenseCount = useMemo(
    () => expenses.filter((e) => e.date.startsWith(currentMonth)).length,
    [currentMonth, expenses]
  );
  const monthBudgets = useMemo(
    // el general va primero
    () => getBudgetsByMonth(currentMonth).slice().sort((a, b) => Number(isGeneralBudget(b)) - Number(isGeneralBudget(a))),
    [currentMonth, budgets]
  );
  const projection = useMemo(
    () => projectMonthEnd(summary.recurringTotal, summary.variableTotal, currentMonth),
    [summary.recurringTotal, summary.variableTotal, currentMonth]
  );

  const budgetAlerts = useMemo(() => {
    return monthBudgets
      .map((b) => {
        const usage = getBudgetUsage(b.categoryId, currentMonth, budgetSpent(b.categoryId, summary));
        if (!usage) return null;
        if (usage.percent < b.alertAt) return null;
        const category = getCategoryById(b.categoryId);
        return { budget: b, usage, categoryName: isGeneralBudget(b) ? 'Presupuesto general' : category?.name ?? b.categoryId, isOver: usage.isOver };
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

  const headerBlock = (
    <View style={[styles.header, bp === 'tablet' && [contentWidthStyle, { paddingHorizontal: 0 }]]}>
      <View>
        <Text style={styles.greeting}>{greeting}</Text>
        <Text style={styles.monthLabel}>{monthLabel}</Text>
      </View>
      <View style={styles.headerRight}>
        <ThemeToggle />
        <TouchableOpacity
          style={styles.settingsBtn}
          onPress={() => navigation.navigate('Settings')}
          accessibilityLabel="Ajustes"
          accessibilityRole="button"
          hitSlop={8}
        >
          <Ionicons name="settings-outline" size={22} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const summaryBlock = (
    <>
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
    </>
  );

  const alertsBlock = (
    <>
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
    </>
  );

  const projectionBlock = (
    <>
        {projection.daysRemaining > 0 && summary.totalSpent > 0 && (
          <View style={styles.projectionCard}>
            <View style={styles.projectionLeft}>
              <Ionicons name="trending-up-outline" size={18} color={COLORS.info} />
              <View style={{ flex: 1 }}>
                <Text style={styles.projectionLabel}>Proyección fin de mes</Text>
                {projection.daysPassed < MIN_PROJECTION_DAYS ? (
                  <Text style={styles.projectionWait}>Disponible a partir del día {MIN_PROJECTION_DAYS}</Text>
                ) : (
                  <Text style={styles.projectionSub}>
                    {summary.recurringTotal > 0 ? `Fijos ${formatCurrency(summary.recurringTotal)} + variables` : 'Variables'}{' '}
                    ~{formatCurrency(projection.dailyAverage)}/día · {projection.daysRemaining === 1 ? 'queda 1 día' : `quedan ${projection.daysRemaining} días`}
                  </Text>
                )}
              </View>
            </View>
            {projection.daysPassed >= MIN_PROJECTION_DAYS && (
              <Text style={styles.projectionAmount}>{formatCurrency(projection.projected)}</Text>
            )}
          </View>
        )}
    </>
  );

  const vehicleBlock = (
    <>
        {vehicleAlerts.length > 0 && (
          <VehicleAlertBanner alerts={vehicleAlerts} vehicleName={activeVehicle?.name ?? ''} />
        )}
    </>
  );

  const budgetsBlock = (
    <>
        {monthBudgets.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Presupuestos</Text>
            {monthBudgets.map((budget) => {
              const spent = budgetSpent(budget.categoryId, summary);
              const category = getCategoryById(budget.categoryId);
              if (!category) return null;
              const usage = getBudgetUsage(budget.categoryId, currentMonth, spent);
              return usage ? (
                <BudgetProgress
                  key={budget.id}
                  category={category}
                  usage={usage}
                  title={isGeneralBudget(budget) ? 'Presupuesto general' : undefined}
                />
              ) : null;
            })}
          </View>
        )}
    </>
  );

  const recentBlock = (
    <>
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
              <Button title="Añadir gasto" icon="add" size="sm" onPress={handleAddExpense} style={{ marginTop: SPACING.md }} />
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
                  <View style={[styles.expenseRowIcon, { backgroundColor: categoryTint(cat?.color ?? COLORS.textMuted, COLORS) + '22' }]}>
                    <Ionicons name={(cat?.icon ?? 'ellipsis-horizontal') as any} size={16} color={categoryTint(cat?.color ?? COLORS.textMuted, COLORS)} />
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
    </>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style={COLORS.isDark ? 'light' : 'dark'} />

      {!isDesktop && headerBlock}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, isDesktop && styles.scrollDesktop]}
      >
        <View style={bp !== 'phone' ? contentWidthStyle : undefined}>
          {isDesktop ? (
            <View style={styles.columns}>
              <View style={styles.colLeft}>
                {headerBlock}
                {summaryBlock}
                {projectionBlock}
                {alertsBlock}
                {vehicleBlock}
                {budgetsBlock}
              </View>
              <View style={styles.colRight}>{recentBlock}</View>
            </View>
          ) : (
            <>
              {summaryBlock}
              {alertsBlock}
              {projectionBlock}
              {vehicleBlock}
              {budgetsBlock}
              {recentBlock}
            </>
          )}
        </View>

        {/* Deja sitio al botón + flotante para que no tape el último elemento */}
        <View style={{ height: 88 }} />
      </ScrollView>

      {/* FAB - Boton añadir gasto */}
      <FloatingAddButton onPress={handleAddExpense} />
    </SafeAreaView>
  );
}

function makeStyles(C: ColorScheme, bp: Breakpoint) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: SPACING.lg,
      paddingVertical: SPACING.sm,
    },
    greeting: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    monthLabel: {
      color: C.textPrimary,
      fontSize: FONTS.sizes.xl,
      ...font('bold'),
      textTransform: 'capitalize',
    },
    headerRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    settingsBtn: { padding: SPACING.sm },
    scroll: { paddingHorizontal: SPACING.lg },
    scrollDesktop: { paddingTop: SPACING.xl },
    columns: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.xl },
    colLeft: { flex: 1.1 },
    colRight: { flex: 1 },
    summaryCard: {
      backgroundColor: C.bgCard,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.md,
      marginBottom: SPACING.md,
    },
    summaryLabel: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular'), marginBottom: 4 },
    summaryAmount: {
      color: C.textPrimary,
      fontSize: bp === 'desktop' ? 44 : FONTS.sizes.xxxl + 4,
      ...font('bold'),
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.5,
      marginBottom: SPACING.md,
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      borderTopWidth: 1,
      borderTopColor: C.border,
      paddingTop: SPACING.sm,
    },
    summaryItem: { flex: 1, alignItems: 'center', gap: 2 },
    summaryItemLabel: { color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular') },
    summaryItemValue: {
      color: C.textPrimary,
      fontSize: FONTS.sizes.sm,
      ...font('bold'),
      fontVariant: ['tabular-nums'],
    },
    dividerV: { width: 1, backgroundColor: C.border },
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
      ...font('bold'),
      marginBottom: SPACING.sm,
    },
    seeAll: { color: C.primary, fontSize: FONTS.sizes.sm, ...font('regular') },
    emptyBox: {
      backgroundColor: C.bgCard,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.xl,
      alignItems: 'center',
      gap: SPACING.sm,
    },
    emptyText: { color: C.textSecondary, fontSize: FONTS.sizes.md, ...font('semibold') },
    emptySubtext: { color: C.textMuted, fontSize: FONTS.sizes.sm, ...font('regular'), textAlign: 'center' },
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
    expenseRowDesc: { flex: 1, color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('medium') },
    expenseRowDate: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    expenseRowAmount: {
      color: C.danger,
      fontSize: FONTS.sizes.sm,
      ...font('bold'),
      fontVariant: ['tabular-nums'],
      minWidth: 70,
      textAlign: 'right',
    },
    projectionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm + 4,
      marginBottom: SPACING.md,
      borderWidth: 1,
      borderColor: C.border,
    },
    projectionLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 },
    projectionLabel: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('semibold') },
    projectionSub: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular'), marginTop: 1 },
    projectionWait: { color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular'), marginTop: 1 },
    projectionAmount: {
      color: C.info,
      fontSize: FONTS.sizes.md,
      ...font('heavy'),
      fontVariant: ['tabular-nums'],
    },
    budgetAlertsBox: { gap: SPACING.xs, marginBottom: SPACING.sm },
    budgetAlertRow: {
      flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
      borderRadius: BORDER_RADIUS.md, padding: SPACING.sm + 2,
      borderWidth: 1,
      backgroundColor: C.bgCard,
    },
    budgetAlertOver: { borderColor: C.danger },
    budgetAlertWarn: { borderColor: C.warning },
    budgetAlertTitle: { fontSize: FONTS.sizes.xs, ...font('bold') },
    budgetAlertDesc: {
      color: C.textSecondary,
      fontSize: FONTS.sizes.sm,
      ...font('regular'),
      fontVariant: ['tabular-nums'],
      marginTop: 1,
    },
  });
}

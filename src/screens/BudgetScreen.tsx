import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Modal,
  LayoutChangeEvent,
} from 'react-native';
import { appAlert } from '../components/AppAlert';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';

import { SPACING, FONTS, BORDER_RADIUS, LABEL_TEXT, ColorScheme, font } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useCurrency } from '../hooks/useCurrency';
import { currencySymbol } from '../constants/currencies';
import { useBreakpoint, useContentWidthStyle } from '../hooks/useBreakpoint';
import { useBudgetStore } from '../store/budgetStore';
import { useExpenseStore } from '../store/expenseStore';
import { CATEGORIES, getCategoryById, GENERAL_BUDGET_ID, GENERAL_CATEGORY, isGeneralBudget, budgetSpent } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';
import Button from '../components/Button';
import BudgetProgress from '../components/BudgetProgress';
import FloatingAddButton from '../components/FloatingAddButton';

export default function BudgetScreen() {
  const COLORS = useColors();
  const currency = useCurrency();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const insets = useSafeAreaInsets();
  const bp = useBreakpoint();
  const contentWidth = useContentWidthStyle();
  const cols = bp === 'desktop' ? 3 : bp === 'tablet' ? 2 : 1;
  const [gridWidth, setGridWidth] = useState(0);
  const onGridLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    setGridWidth((prev) => (prev === w ? prev : w));
  };
  const cardWidth = cols > 1 && gridWidth > 0 ? Math.floor((gridWidth - SPACING.md * (cols - 1)) / cols) : undefined;
  const modalBoxStyle = bp === 'phone' ? undefined : { maxWidth: 480 };

  const currentMonth = format(new Date(), 'yyyy-MM');
  const { budgets, addBudget, deleteBudget, getBudgetUsage } = useBudgetStore();
  const { expenses, getMonthSummary } = useExpenseStore();
  const summary = useMemo(() => getMonthSummary(currentMonth), [currentMonth, expenses]);

  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [alertPercent, setAlertPercent] = useState('80');
  const [errors, setErrors] = useState<{ category?: string; amount?: string }>({});

  const monthBudgets = budgets.filter((b) => b.month === currentMonth);
  const generalBudget = monthBudgets.find(isGeneralBudget);
  const categoryBudgets = monthBudgets.filter((b) => !isGeneralBudget(b));
  const budgetedCategoryIds = new Set(monthBudgets.map((b) => b.categoryId));
  const availableCategories = CATEGORIES.filter((c) => !budgetedCategoryIds.has(c.id));

  const handleAddBudget = () => {
    const newErrors: { category?: string; amount?: string } = {};
    if (!selectedCategoryId) newErrors.category = 'Selecciona una categoria';
    if (!budgetAmount.trim()) newErrors.amount = 'Introduce un importe';
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }

    addBudget({
      categoryId: selectedCategoryId,
      amount: parseFloat(budgetAmount.replace(',', '.')),
      month: currentMonth,
      alertAt: parseInt(alertPercent) || 80,
    });
    setShowAddModal(false);
    setSelectedCategoryId('');
    setBudgetAmount('');
    setAlertPercent('80');
    setErrors({});
  };

  // El general no se suma a los limites por categoria (contaria dos veces)
  const categorySum = categoryBudgets.reduce((s, b) => s + b.amount, 0);
  const totalBudget = categoryBudgets.length > 0 ? categorySum : generalBudget?.amount ?? 0;
  const totalSpent = summary.totalSpent;
  const budgetPercent = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  const renderBudgetItem = (budget: (typeof monthBudgets)[number], grid: boolean) => {
    const category = getCategoryById(budget.categoryId);
    if (!category) return null;
    const spent = budgetSpent(budget.categoryId, summary);
    const usage = getBudgetUsage(budget.categoryId, currentMonth, spent);
    if (!usage) return null;
    const general = isGeneralBudget(budget);
    return (
      <View
        key={budget.id}
        style={[{ marginBottom: SPACING.sm }, grid && cols > 1 && { width: cardWidth ?? '100%' }]}
      >
        <BudgetProgress category={category} usage={usage} title={general ? 'Presupuesto general' : undefined} />
        <TouchableOpacity
          style={styles.deleteBudgetBtn}
          onPress={() =>
            appAlert(
              'Eliminar presupuesto',
              general ? '¿Eliminar el presupuesto general?' : `¿Eliminar el presupuesto de ${category.name}?`,
              [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Eliminar', style: 'destructive', onPress: () => deleteBudget(budget.id) },
              ]
            )
          }
        >
          <Text style={styles.deleteBudgetText}>Eliminar presupuesto</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.header, contentWidth]}>
        <Text style={styles.title}>Presupuesto</Text>
        <TouchableOpacity
          onPress={() => setShowAddModal(true)}
          accessibilityRole="button"
          accessibilityLabel="Añadir presupuesto"
          hitSlop={8}
        >
          <Ionicons name="add-circle-outline" size={26} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[{ padding: SPACING.md }, contentWidth]}>
        {/* Resumen global */}
        <View style={styles.globalCard}>
          <Text style={styles.globalLabel}>Presupuesto total del mes</Text>
          <View style={styles.globalRow}>
            <Text style={styles.globalSpent}>{formatCurrency(totalSpent)}</Text>
            <Text style={styles.globalOf}> de </Text>
            <Text style={styles.globalBudget}>{formatCurrency(totalBudget)}</Text>
          </View>
          <View style={styles.globalBarWrapper}>
            <View
              style={[
                styles.globalBar,
                {
                  width: `${Math.min(budgetPercent, 100)}%`,
                  backgroundColor:
                    budgetPercent > 100
                      ? COLORS.danger
                      : budgetPercent > 80
                      ? COLORS.warning
                      : COLORS.success,
                },
              ]}
            />
          </View>
          <Text style={styles.globalPercent}>{budgetPercent.toFixed(0)}% utilizado</Text>
        </View>

        {/* Presupuesto general (destacado) */}
        {generalBudget && renderBudgetItem(generalBudget, false)}

        {/* Presupuestos por categoria */}
        {monthBudgets.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="wallet-outline" size={52} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Sin presupuestos</Text>
            <Text style={styles.emptySubtext}>
              Crea presupuestos por categoria para controlar tus gastos
            </Text>
            <Button
              title="Crear presupuesto"
              icon="add"
              onPress={() => setShowAddModal(true)}
              style={{ marginTop: SPACING.sm }}
            />
          </View>
        ) : categoryBudgets.length > 0 && (
          <View
            onLayout={onGridLayout}
            style={cols > 1 ? { flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACING.md } : undefined}
          >
          {categoryBudgets.map((budget) => renderBudgetItem(budget, true))}
          </View>
        )}

        {/* Categorias sin presupuesto con gasto */}
        {Object.entries(summary.byCategory)
          .filter(([catId]) => !monthBudgets.some((b) => b.categoryId === catId))
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([catId, amount]) => {
            const cat = getCategoryById(catId);
            if (!cat) return null;
            return (
              <View key={catId} style={styles.noBudgetItem}>
                <View style={[styles.catDot, { backgroundColor: cat.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.catName}>{cat.name}</Text>
                  <Text style={styles.catAmount}>{formatCurrency(amount)}</Text>
                </View>
                <TouchableOpacity
                  style={styles.setBudgetBtn}
                  onPress={() => { setSelectedCategoryId(catId); setShowAddModal(true); }}
                >
                  <Text style={styles.setBudgetText}>Añadir limite</Text>
                </TouchableOpacity>
              </View>
            );
          })}

        <View style={{ height: 88 }} />
      </ScrollView>
      {!showAddModal && <FloatingAddButton />}

      {/* Modal añadir presupuesto */}
      <Modal visible={showAddModal} transparent animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalSheet, { paddingTop: insets.top }]}>
         <View style={[{ flex: 1, width: '100%', alignSelf: 'center' }, modalBoxStyle]}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => { setShowAddModal(false); setSelectedCategoryId(''); setBudgetAmount(''); setAlertPercent('80'); setErrors({}); }}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              hitSlop={8}
            >
              <Ionicons name="close" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Nuevo Presupuesto</Text>
            <TouchableOpacity onPress={handleAddBudget}>
              <Text style={{ color: COLORS.primary, ...font('bold'), fontSize: FONTS.sizes.md }}>
                Guardar
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
            <Text style={styles.fieldLabel}>Categoria</Text>
            {errors.category && <Text style={styles.errorText}>{errors.category}</Text>}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginBottom: SPACING.md }}>
                {(
                  <TouchableOpacity
                    disabled={!!generalBudget}
                    accessibilityState={{ disabled: !!generalBudget }}
                    style={[
                      styles.catChip,
                      !!generalBudget && { opacity: 0.4 },
                      selectedCategoryId === GENERAL_BUDGET_ID && {
                        backgroundColor: COLORS.textPrimary,
                        borderColor: COLORS.textPrimary,
                      },
                    ]}
                    onPress={() => { setSelectedCategoryId(GENERAL_BUDGET_ID); setErrors((e) => ({ ...e, category: undefined })); }}
                    accessibilityRole="button"
                    accessibilityLabel="Presupuesto general"
                  >
                    <Ionicons
                      name={GENERAL_CATEGORY.icon as any}
                      size={14}
                      color={selectedCategoryId === GENERAL_BUDGET_ID ? COLORS.bg : COLORS.textMuted}
                    />
                    <Text style={[styles.catChipText, selectedCategoryId === GENERAL_BUDGET_ID && { color: COLORS.bg }]}>
                      General
                    </Text>
                  </TouchableOpacity>
                )}
                {availableCategories.map((cat) => (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.catChip,
                      selectedCategoryId === cat.id && {
                        backgroundColor: COLORS.textPrimary,
                        borderColor: COLORS.textPrimary,
                      },
                    ]}
                    onPress={() => { setSelectedCategoryId(cat.id); setErrors((e) => ({ ...e, category: undefined })); }}
                  >
                    <Ionicons
                      name={cat.icon as any}
                      size={14}
                      color={selectedCategoryId === cat.id ? COLORS.bg : COLORS.textMuted}
                    />
                    <Text style={[styles.catChipText, selectedCategoryId === cat.id && { color: COLORS.bg }]}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
            </View>
            {generalBudget && (
              <Text style={styles.helpText}>Ya tienes un presupuesto general este mes</Text>
            )}
            {selectedCategoryId === GENERAL_BUDGET_ID && (
              <Text style={styles.helpText}>Cuenta todos tus gastos del mes</Text>
            )}

            <Text style={styles.fieldLabel}>Limite mensual ({currencySymbol(currency)})</Text>
            {errors.amount && <Text style={styles.errorText}>{errors.amount}</Text>}
            <TextInput
              style={[styles.input, errors.amount ? { borderColor: COLORS.danger } : null]}
              value={budgetAmount}
              onChangeText={(v) => { setBudgetAmount(v); setErrors((e) => ({ ...e, amount: undefined })); }}
              placeholder="300"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
            />

            <Text style={[styles.fieldLabel, { marginTop: SPACING.md }]}>
              Alertar al {alertPercent}%
            </Text>
            <View style={{ flexDirection: 'row', gap: SPACING.xs }}>
              {['50', '70', '80', '90'].map((pct) => (
                <TouchableOpacity
                  key={pct}
                  style={[styles.pctChip, alertPercent === pct && styles.pctChipActive]}
                  onPress={() => setAlertPercent(pct)}
                >
                  <Text style={[styles.pctText, alertPercent === pct && styles.pctTextActive]}>
                    {pct}%
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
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
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
    },
    title: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, ...font('heavy') },
    globalCard: {
      backgroundColor: C.bgCard,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.md,
      marginBottom: SPACING.md,
    },
    globalLabel: { color: C.textSecondary, fontSize: FONTS.sizes.sm, marginBottom: 4, ...font('regular') },
    globalRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: SPACING.sm },
    globalSpent: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, ...font('bold'), fontVariant: ['tabular-nums'] },
    globalOf: { color: C.textMuted, fontSize: FONTS.sizes.md, ...font('regular') },
    globalBudget: { color: C.textSecondary, fontSize: FONTS.sizes.lg, ...font('semibold'), fontVariant: ['tabular-nums'] },
    globalBarWrapper: { height: 8, backgroundColor: C.bgCardLight, borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
    globalBar: { height: 8, borderRadius: 4 },
    globalPercent: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    emptyBox: { alignItems: 'center', paddingVertical: SPACING.xxl, gap: SPACING.sm },
    emptyTitle: { color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold') },
    emptySubtext: { color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center', ...font('regular') },
    deleteBudgetBtn: { alignSelf: 'flex-end', marginTop: 4 },
    deleteBudgetText: { color: C.danger, fontSize: FONTS.sizes.xs, ...font('regular') },
    noBudgetItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: SPACING.sm,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
      gap: SPACING.sm,
    },
    catDot: { width: 10, height: 10, borderRadius: 5 },
    catName: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    catAmount: { color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('bold'), fontVariant: ['tabular-nums'] },
    setBudgetBtn: {
      backgroundColor: 'transparent',
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: C.primary,
    },
    setBudgetText: { color: C.primary, fontSize: FONTS.sizes.xs, ...font('semibold') },
    modalSheet: { flex: 1, backgroundColor: C.bg },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: SPACING.md,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
    },
    modalTitle: { color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold') },
    fieldLabel: {
      ...LABEL_TEXT,
      color: C.textSecondary,
      marginBottom: SPACING.xs,
    },
    input: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm + 4,
      color: C.textPrimary,
      fontSize: FONTS.sizes.md,
      ...font('regular'),
      borderWidth: 1,
      borderColor: C.border,
    },
    catChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'transparent',
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: C.border,
    },
    catChipText: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    pctChip: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: 'transparent',
      borderRadius: BORDER_RADIUS.md,
      paddingVertical: SPACING.xs + 2,
      borderWidth: 1,
      borderColor: C.border,
    },
    pctChipActive: { backgroundColor: C.textPrimary, borderColor: C.textPrimary },
    pctText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    pctTextActive: { color: C.bg, ...font('bold') },
    helpText: { color: C.textMuted, fontSize: FONTS.sizes.xs, marginTop: -SPACING.xs, marginBottom: SPACING.md, ...font('regular') },
    errorText: { color: C.danger, fontSize: FONTS.sizes.xs, marginBottom: SPACING.xs, ...font('regular') },
  });
}

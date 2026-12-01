import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Modal,
} from 'react-native';
import { appAlert } from '../components/AppAlert';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';

import { SPACING, FONTS, BORDER_RADIUS, LABEL_TEXT, ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useBudgetStore } from '../store/budgetStore';
import { useExpenseStore } from '../store/expenseStore';
import { CATEGORIES, getCategoryById } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';
import Button from '../components/Button';
import BudgetProgress from '../components/BudgetProgress';
import FloatingAddButton from '../components/FloatingAddButton';

export default function BudgetScreen() {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const insets = useSafeAreaInsets();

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

  const totalBudget = monthBudgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = summary.totalSpent;
  const budgetPercent = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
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

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: SPACING.md }}>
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
        ) : (
          monthBudgets.map((budget) => {
            const category = getCategoryById(budget.categoryId);
            if (!category) return null;
            const spent = summary.byCategory[budget.categoryId] ?? 0;
            const usage = getBudgetUsage(budget.categoryId, currentMonth, spent);
            return usage ? (
              <View key={budget.id} style={{ marginBottom: SPACING.sm }}>
                <BudgetProgress category={category} usage={usage} />
                <TouchableOpacity
                  style={styles.deleteBudgetBtn}
                  onPress={() =>
                    appAlert(
                      'Eliminar presupuesto',
                      `¿Eliminar el presupuesto de ${category.name}?`,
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
            ) : null;
          })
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

        <View style={{ height: 80 }} />
      </ScrollView>
      {!showAddModal && <FloatingAddButton />}

      {/* Modal añadir presupuesto */}
      <Modal visible={showAddModal} transparent animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalSheet, { paddingTop: insets.top }]}>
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
              <Text style={{ color: COLORS.primary, fontWeight: FONTS.weights.bold, fontSize: FONTS.sizes.md }}>
                Guardar
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: SPACING.md }}>
            <Text style={styles.fieldLabel}>Categoria</Text>
            {errors.category && <Text style={styles.errorText}>{errors.category}</Text>}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.md }}>
              <View style={{ flexDirection: 'row', gap: SPACING.xs }}>
                {availableCategories.map((cat) => (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.catChip,
                      selectedCategoryId === cat.id && {
                        backgroundColor: cat.color + '30',
                        borderColor: cat.color,
                      },
                    ]}
                    onPress={() => { setSelectedCategoryId(cat.id); setErrors((e) => ({ ...e, category: undefined })); }}
                  >
                    <Ionicons
                      name={cat.icon as any}
                      size={14}
                      color={selectedCategoryId === cat.id ? cat.color : COLORS.textMuted}
                    />
                    <Text style={[styles.catChipText, selectedCategoryId === cat.id && { color: cat.color }]}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text style={styles.fieldLabel}>Limite mensual (€)</Text>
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
    title: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, fontWeight: FONTS.weights.heavy },
    globalCard: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.xl,
      padding: SPACING.md,
      marginBottom: SPACING.md,
    },
    globalLabel: { color: C.textSecondary, fontSize: FONTS.sizes.sm, marginBottom: 4 },
    globalRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: SPACING.sm },
    globalSpent: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, fontWeight: FONTS.weights.heavy },
    globalOf: { color: C.textMuted, fontSize: FONTS.sizes.md },
    globalBudget: { color: C.textSecondary, fontSize: FONTS.sizes.lg, fontWeight: FONTS.weights.semibold },
    globalBarWrapper: { height: 8, backgroundColor: C.bgCardLight, borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
    globalBar: { height: 8, borderRadius: 4 },
    globalPercent: { color: C.textMuted, fontSize: FONTS.sizes.xs },
    emptyBox: { alignItems: 'center', paddingVertical: SPACING.xxl, gap: SPACING.sm },
    emptyTitle: { color: C.textPrimary, fontSize: FONTS.sizes.lg, fontWeight: FONTS.weights.bold },
    emptySubtext: { color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center' },
    deleteBudgetBtn: { alignSelf: 'flex-end', marginTop: 4 },
    deleteBudgetText: { color: C.danger, fontSize: FONTS.sizes.xs },
    noBudgetItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm,
      marginBottom: SPACING.xs,
      gap: SPACING.sm,
    },
    catDot: { width: 10, height: 10, borderRadius: 5 },
    catName: { color: C.textSecondary, fontSize: FONTS.sizes.sm },
    catAmount: { color: C.textPrimary, fontSize: FONTS.sizes.md, fontWeight: FONTS.weights.bold },
    setBudgetBtn: {
      backgroundColor: C.primary + '22',
      borderRadius: BORDER_RADIUS.full,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: C.primary + '44',
    },
    setBudgetText: { color: C.primary, fontSize: FONTS.sizes.xs, fontWeight: FONTS.weights.semibold },
    modalSheet: { flex: 1, backgroundColor: C.bg },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: SPACING.md,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
    },
    modalTitle: { color: C.textPrimary, fontSize: FONTS.sizes.lg, fontWeight: FONTS.weights.bold },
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
      borderWidth: 1,
      borderColor: C.border,
    },
    catChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.full,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: C.border,
    },
    catChipText: { color: C.textMuted, fontSize: FONTS.sizes.xs },
    pctChip: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      paddingVertical: SPACING.xs + 2,
      borderWidth: 1,
      borderColor: C.border,
    },
    pctChipActive: { backgroundColor: C.primary + '22', borderColor: C.primary },
    pctText: { color: C.textSecondary, fontSize: FONTS.sizes.sm },
    pctTextActive: { color: C.primary, fontWeight: FONTS.weights.bold },
    errorText: { color: C.danger, fontSize: FONTS.sizes.xs, marginBottom: SPACING.xs },
  });
}

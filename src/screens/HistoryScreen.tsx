import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  SectionList,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { format, subMonths, isToday, isYesterday, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useExpenseStore } from '../store/expenseStore';
import { CATEGORIES } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';
import { Expense } from '../types';
import ExpenseCard from '../components/ExpenseCard';
import FloatingAddButton from '../components/FloatingAddButton';
import Button from '../components/Button';
import { showUndoToast } from '../components/AppToast';

function dateLabel(dateStr: string): string {
  const d = parseISO(dateStr);
  if (isToday(d)) return 'Hoy';
  if (isYesterday(d)) return 'Ayer';
  return format(d, "d 'de' MMMM", { locale: es });
}

export default function HistoryScreen() {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);

  const navigation = useNavigation<any>();
  const { expenses: allExpenses, getFilteredExpenses, deleteExpense, restoreExpense } = useExpenseStore();
  const [search, setSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const handleDelete = (expense: Expense) => {
    const copy = { ...expense };
    deleteExpense(expense.id);
    showUndoToast('Gasto eliminado', () => restoreExpense(copy));
  };

  const clearFilters = () => {
    setSearch('');
    setSelectedMonth(format(new Date(), 'yyyy-MM'));
    setSelectedCategoryId(null);
  };

  const months = useMemo(() =>
    Array.from({ length: 12 }, (_, i) => {
      const d = subMonths(new Date(), i);
      return {
        value: format(d, 'yyyy-MM'),
        short: format(d, 'MMM', { locale: es }),
        year: format(d, 'yy'),
      };
    }), []);

  const allCategories = useMemo(
    () => [
      { id: null, name: 'Todos', icon: 'apps-outline', color: COLORS.primary },
      ...CATEGORIES,
    ],
    [COLORS.primary]
  );

  const expenses = useMemo(
    () =>
      getFilteredExpenses({
        month: selectedMonth,
        categoryId: selectedCategoryId ?? undefined,
        search: search.trim() || undefined,
      }),
    [selectedMonth, selectedCategoryId, search, allExpenses]
  );

  // Agrupar por fecha
  const sections = useMemo(() => {
    const map: Record<string, Expense[]> = {};
    for (const e of expenses) {
      if (!map[e.date]) map[e.date] = [];
      map[e.date].push(e);
    }
    return Object.entries(map)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, data]) => ({
        title: dateLabel(date),
        total: data.reduce((s, e) => s + e.amount, 0),
        data,
      }));
  }, [expenses]);

  const totalFiltered = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Historial</Text>
          <Text style={styles.subtitle}>
            {expenses.length} {expenses.length === 1 ? 'gasto' : 'gastos'}
          </Text>
        </View>
        <View style={styles.totalBox}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalAmount}>{formatCurrency(totalFiltered)}</Text>
        </View>
      </View>

      {/* Buscador */}
      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por descripcion..."
          placeholderTextColor={COLORS.textMuted}
        />
        {search.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearch('')}
            accessibilityRole="button"
            accessibilityLabel="Borrar busqueda"
            hitSlop={12}
          >
            <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Selector de mes - chips compactos */}
      <FlatList
        horizontal
        data={months}
        keyExtractor={(m) => m.value}
        showsHorizontalScrollIndicator={false}
        style={styles.monthList}
        contentContainerStyle={styles.monthListContent}
        renderItem={({ item }) => {
          const active = selectedMonth === item.value;
          return (
            <TouchableOpacity
              style={[styles.monthChip, active && styles.monthChipActive]}
              onPress={() => setSelectedMonth(item.value)}
              activeOpacity={0.7}
            >
              <Text style={[styles.monthChipShort, active && styles.monthChipTextActive]}>
                {item.short}
              </Text>
              <Text style={[styles.monthChipYear, active && styles.monthChipYearActive]}>
                {item.year}
              </Text>
            </TouchableOpacity>
          );
        }}
      />

      {/* Filtro por categoria - pills con punto de color */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.catList}
        contentContainerStyle={styles.catListContent}
      >
        {allCategories.map((item) => {
          const active = selectedCategoryId === item.id;
          return (
            <TouchableOpacity
              key={item.id ?? 'all'}
              style={[styles.catChip, active && { borderColor: item.color, backgroundColor: item.color + '18' }]}
              onPress={() => setSelectedCategoryId(active ? null : item.id)}
            >
              <View style={[styles.catDot, { backgroundColor: active ? item.color : COLORS.textMuted + '60' }]} />
              <Text style={[styles.catChipText, active && { color: item.color, fontWeight: FONTS.weights.semibold }]}>
                {item.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Lista agrupada por fecha */}
      {sections.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="receipt-outline" size={52} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>Sin gastos</Text>
          <Text style={styles.emptySubtext}>
            {search || selectedCategoryId
              ? 'Prueba a cambiar los filtros'
              : 'No hay gastos en este periodo'}
          </Text>
          {allExpenses.length === 0 ? (
            <Button
              title="Añadir gasto"
              icon="add"
              size="sm"
              onPress={() => navigation.navigate('AddExpense', {})}
              style={styles.emptyAction}
            />
          ) : (
            <Button
              title="Limpiar filtros"
              variant="secondary"
              size="sm"
              onPress={clearFilters}
              style={styles.emptyAction}
            />
          )}
        </View>
      ) : (
        <SectionList
          style={{ flex: 1 }}
          ListHeaderComponent={<Text style={styles.deleteHint}>Mantén pulsado un gasto para borrarlo</Text>}
          sections={sections}
          keyExtractor={(e) => e.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionDate}>{section.title}</Text>
              <Text style={styles.sectionTotal}>{formatCurrency(section.total)}</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <ExpenseCard expense={item} onDelete={() => handleDelete(item)} />
          )}
        />
      )}
      <FloatingAddButton />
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
      paddingTop: SPACING.xs,
      paddingBottom: SPACING.sm,
    },
    title: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, fontWeight: FONTS.weights.heavy },
    subtitle: { color: C.textMuted, fontSize: FONTS.sizes.sm, marginTop: 2 },
    totalBox: { alignItems: 'flex-end' },
    totalLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs },
    totalAmount: { color: C.primary, fontSize: FONTS.sizes.xl, fontWeight: FONTS.weights.heavy },

    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      marginHorizontal: SPACING.md,
      marginBottom: SPACING.sm,
      paddingHorizontal: SPACING.sm,
      borderWidth: 1,
      borderColor: C.border,
      gap: SPACING.xs,
      height: 40,
    },
    searchInput: {
      flex: 1,
      color: C.textPrimary,
      fontSize: FONTS.sizes.sm,
    },

    // Mes: fila compacta con altura fija
    monthList: { flexGrow: 0, maxHeight: 60 },
    monthListContent: {
      paddingHorizontal: SPACING.md,
      gap: SPACING.xs,
      paddingBottom: SPACING.xs,
    },
    monthChip: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      borderColor: C.border,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xs,
      minWidth: 52,
      height: 48,
    },
    monthChipActive: {
      backgroundColor: C.primary + '18',
      borderColor: C.primary,
    },
    monthChipShort: {
      color: C.textSecondary,
      fontSize: FONTS.sizes.sm,
      fontWeight: FONTS.weights.semibold,
      textTransform: 'capitalize',
    },
    monthChipYear: {
      color: C.textMuted,
      fontSize: FONTS.sizes.xs,
      marginTop: 1,
    },
    monthChipTextActive: { color: C.primary },
    monthChipYearActive: { color: C.primary + 'AA' },

    // Categorias: fila con puntos
    catList: { flexGrow: 0, maxHeight: 44 },
    catListContent: {
      paddingHorizontal: SPACING.md,
      gap: SPACING.xs,
      paddingBottom: SPACING.xs,
      paddingTop: SPACING.xs,
    },
    catChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.full,
      paddingHorizontal: SPACING.sm,
      height: 30,
      borderWidth: 1,
      borderColor: C.border,
    },
    catDot: { width: 7, height: 7, borderRadius: 4 },
    catChipText: { color: C.textSecondary, fontSize: FONTS.sizes.xs },

    // Lista agrupada
    listContent: { paddingHorizontal: SPACING.md, paddingBottom: 80, paddingTop: SPACING.sm },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: SPACING.sm,
      marginBottom: SPACING.xs,
      paddingHorizontal: 2,
    },
    sectionDate: {
      color: C.textSecondary,
      fontSize: FONTS.sizes.sm,
      fontWeight: FONTS.weights.bold,
    },
    sectionTotal: {
      color: C.textMuted,
      fontSize: FONTS.sizes.xs,
      fontWeight: FONTS.weights.semibold,
    },

    emptyBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: SPACING.xxl,
      gap: SPACING.sm,
    },
    emptyAction: { marginTop: SPACING.md },
    deleteHint: { color: C.textMuted, fontSize: FONTS.sizes.xs, textAlign: 'center', marginBottom: SPACING.xs },
    emptyTitle: { color: C.textSecondary, fontSize: FONTS.sizes.lg, fontWeight: FONTS.weights.bold },
    emptySubtext: { color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center' },
  });
}

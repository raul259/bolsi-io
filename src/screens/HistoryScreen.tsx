import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  SectionList,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Pressable,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  format, subMonths, addMonths, addDays, addWeeks, isToday, isYesterday, parseISO,
  startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isSameMonth,
} from 'date-fns';
import { es } from 'date-fns/locale';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, font, categoryTint } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useCurrency } from '../hooks/useCurrency';
import { useBreakpoint, useContentWidthStyle } from '../hooks/useBreakpoint';
import { useExpenseStore } from '../store/expenseStore';
import { CATEGORIES } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';
import { Expense } from '../types';
import ExpenseCard from '../components/ExpenseCard';
import FloatingAddButton from '../components/FloatingAddButton';
import Button from '../components/Button';
import { showUndoToast } from '../components/AppToast';

type PeriodMode = 'day' | 'week' | 'month';
const MODES: { id: PeriodMode; label: string }[] = [
  { id: 'day', label: 'Día' },
  { id: 'week', label: 'Semana' },
  { id: 'month', label: 'Mes' },
];
const WEEK_OPTS = { weekStartsOn: 1 as const };

function periodRange(ref: Date, mode: PeriodMode): { start: Date; end: Date } {
  if (mode === 'day') return { start: startOfDay(ref), end: endOfDay(ref) };
  if (mode === 'week') return { start: startOfWeek(ref, WEEK_OPTS), end: endOfWeek(ref, WEEK_OPTS) };
  return { start: startOfMonth(ref), end: endOfMonth(ref) };
}

function shiftRef(ref: Date, mode: PeriodMode, delta: number): Date {
  if (mode === 'day') return addDays(ref, delta);
  if (mode === 'week') return addWeeks(ref, delta);
  return addMonths(ref, delta);
}

function capitalize(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function periodLabel(ref: Date, mode: PeriodMode): string {
  if (mode === 'day') {
    if (isToday(ref)) return 'Hoy';
    if (isYesterday(ref)) return 'Ayer';
    return capitalize(format(ref, 'EEEE d MMM yyyy', { locale: es }));
  }
  const { start, end } = periodRange(ref, mode);
  if (mode === 'week') {
    const now = new Date();
    if (now >= start && now <= end) return 'Esta semana';
    const endTxt = format(end, 'd MMM yyyy', { locale: es });
    if (isSameMonth(start, end)) return `${format(start, 'd', { locale: es })} – ${endTxt}`;
    if (start.getFullYear() === end.getFullYear()) {
      return `${format(start, 'd MMM', { locale: es })} – ${endTxt}`;
    }
    return `${format(start, 'd MMM yyyy', { locale: es })} – ${endTxt}`;
  }
  return capitalize(format(ref, 'MMMM yyyy', { locale: es }));
}

function dateLabel(dateStr: string): string {
  const d = parseISO(dateStr);
  if (isToday(d)) return 'Hoy';
  if (isYesterday(d)) return 'Ayer';
  return format(d, "d 'de' MMMM", { locale: es });
}

export default function HistoryScreen() {
  const COLORS = useColors();
  useCurrency();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);

  const navigation = useNavigation<any>();
  const bp = useBreakpoint();
  const contentWidth = useContentWidthStyle();
  const wrapStyle = [{ flex: 1 }, contentWidth, bp === 'desktop' && { maxWidth: 760 }];
  const { expenses: allExpenses, getFilteredExpenses, deleteExpense, restoreExpense } = useExpenseStore();
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<PeriodMode>('month');
  const [refDate, setRefDate] = useState<Date>(() => new Date());
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const handleDelete = (expense: Expense) => {
    const copy = { ...expense };
    deleteExpense(expense.id);
    showUndoToast('Gasto eliminado', () => restoreExpense(copy));
  };

  const clearFilters = () => {
    setSearch('');
    setMode('month');
    setRefDate(new Date());
    setSelectedCategoryId(null);
  };

  // Periodo: [start, end] segun modo; limite: mes actual y los 11 anteriores
  const range = useMemo(() => periodRange(refDate, mode), [refDate, mode]);
  const startStr = format(range.start, 'yyyy-MM-dd');
  const endStr = format(range.end, 'yyyy-MM-dd');
  const oldestStart = startOfMonth(subMonths(new Date(), 11));
  const prevRange = periodRange(shiftRef(refDate, mode, -1), mode);
  const nextRange = periodRange(shiftRef(refDate, mode, 1), mode);
  const canGoPrev = prevRange.end >= oldestStart;
  const canGoNext = nextRange.start <= new Date();
  const label = periodLabel(refDate, mode);
  const shiftPeriod = (delta: number) => setRefDate(shiftRef(refDate, mode, delta));
  const changeMode = (next: PeriodMode) => {
    if (next === mode) return;
    const now = new Date();
    const containsToday = now >= range.start && now <= range.end;
    setRefDate(containsToday ? now : range.start);
    setMode(next);
  };

  const [catModalOpen, setCatModalOpen] = useState(false);
  const selectedCategory = CATEGORIES.find((c) => c.id === selectedCategoryId) ?? null;
  const allCategories = useMemo(
    () => [
      { id: null as string | null, name: 'Todas', icon: 'apps-outline', color: COLORS.primary },
      ...CATEGORIES,
    ],
    [COLORS.primary]
  );
  const pickCategory = (id: string | null) => {
    setSelectedCategoryId(id);
    setCatModalOpen(false);
  };
  const isMobile = bp === 'phone';
  const hasActiveFilters = !!search || !!selectedCategoryId || mode !== 'month' || !isSameMonth(refDate, new Date());

  const expenses = useMemo(
    () =>
      getFilteredExpenses({
        categoryId: selectedCategoryId ?? undefined,
        search: search.trim() || undefined,
      }).filter((e) => e.date >= startStr && e.date <= endStr),
    [startStr, endStr, selectedCategoryId, search, allExpenses]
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
      <View style={wrapStyle}>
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
      <View style={styles.filterRow}>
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
        <View
          style={[
            styles.filterBtn,
            selectedCategory && { borderColor: COLORS.textPrimary },
          ]}
        >
          <TouchableOpacity
            style={styles.filterBtnMain}
            onPress={() => setCatModalOpen(true)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Filtrar por categoria"
          >
            {selectedCategory ? (
              <View style={[styles.catDot, { backgroundColor: categoryTint(selectedCategory.color, COLORS) }]} />
            ) : (
              <Ionicons name="options-outline" size={16} color={COLORS.textSecondary} />
            )}
            <Text style={styles.filterBtnText} numberOfLines={1}>
              {selectedCategory ? selectedCategory.name : 'Todas'}
            </Text>
          </TouchableOpacity>
          {selectedCategory && (
            <TouchableOpacity
              onPress={() => setSelectedCategoryId(null)}
              accessibilityRole="button"
              accessibilityLabel="Quitar filtro de categoría"
              hitSlop={8}
            >
              <Ionicons name="close" size={14} color={COLORS.textPrimary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Modo de periodo */}
      <View style={styles.segment}>
        {MODES.map((m) => {
          const active = mode === m.id;
          return (
            <TouchableOpacity
              key={m.id}
              style={[styles.segmentOpt, active && { backgroundColor: COLORS.textPrimary }]}
              onPress={() => changeMode(m.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segmentText, active && { color: COLORS.bg }]}>{m.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Selector de periodo */}
      <View style={styles.monthRow}>
        <TouchableOpacity
          style={[styles.monthBtn, !canGoPrev && { opacity: 0.3 }]}
          onPress={() => shiftPeriod(-1)}
          disabled={!canGoPrev}
          accessibilityRole="button"
          accessibilityLabel="Mes anterior"
        >
          <Ionicons name="chevron-back" size={18} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.monthLabel}>{label}</Text>
        <TouchableOpacity
          style={[styles.monthBtn, !canGoNext && { opacity: 0.3 }]}
          onPress={() => shiftPeriod(1)}
          disabled={!canGoNext}
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
        >
          <Ionicons name="chevron-forward" size={18} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Modal de categoria */}
      <Modal
        visible={catModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCatModalOpen(false)}
      >
        <Pressable
          style={[styles.modalOverlay, isMobile ? styles.modalOverlayPhone : styles.modalOverlayCenter]}
          onPress={() => setCatModalOpen(false)}
        >
          <Pressable style={[styles.modalBox, isMobile && styles.modalBoxPhone]} onPress={() => {}}>
            <Text style={styles.modalTitle}>Filtrar por categoría</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalChips}>
                {allCategories.map((item) => {
                  const active = selectedCategoryId === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id ?? 'all'}
                      style={[styles.catChip, active && { borderColor: COLORS.textPrimary, backgroundColor: COLORS.textPrimary }]}
                      onPress={() => pickCategory(item.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <View style={[styles.catDot, { backgroundColor: categoryTint(item.color, COLORS) }]} />
                      <Text style={[styles.catChipText, active && { color: COLORS.bg, ...font('semibold') }]}>
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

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
          {!hasActiveFilters ? (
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
          renderSectionHeader={({ section }) => mode === 'day' ? null : (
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
      </View>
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
      paddingTop: SPACING.md,
      paddingBottom: SPACING.sm,
    },
    title: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, ...font('heavy') },
    subtitle: { color: C.textMuted, fontSize: FONTS.sizes.sm, marginTop: 2, ...font('regular') },
    totalBox: { alignItems: 'flex-end' },
    totalLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    totalAmount: { color: C.primary, fontSize: FONTS.sizes.xl, ...font('bold'), fontVariant: ['tabular-nums'] },

    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      flex: 1,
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
      ...font('regular'),
    },

    filterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      marginHorizontal: SPACING.md,
      marginBottom: SPACING.sm,
    },
    filterBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      height: 40,
      maxWidth: 160,
      paddingHorizontal: SPACING.sm,
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.bgCard,
    },
    filterBtnMain: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
    filterBtnText: { color: C.textPrimary, fontSize: FONTS.sizes.sm, flexShrink: 1, ...font('medium') },

    segment: {
      flexDirection: 'row',
      marginHorizontal: SPACING.md,
      marginBottom: SPACING.sm,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      overflow: 'hidden',
    },
    segmentOpt: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 34 },
    segmentText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('medium') },

    monthRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: SPACING.md,
      marginBottom: SPACING.sm,
    },
    monthBtn: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
    },
    monthLabel: { color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('semibold') },

    modalOverlay: { flex: 1, backgroundColor: C.overlay },
    modalOverlayCenter: { alignItems: 'center', justifyContent: 'center', padding: SPACING.md },
    modalOverlayPhone: { justifyContent: 'flex-end' },
    modalBox: {
      width: '100%',
      maxWidth: 480,
      maxHeight: '70%',
      backgroundColor: C.bgCard,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.md,
      gap: SPACING.md,
    },
    modalBoxPhone: { maxWidth: undefined, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
    modalTitle: { color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold') },
    modalChips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },

    catChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'transparent',
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm,
      height: 34,
      borderWidth: 1,
      borderColor: C.border,
    },
    catDot: { width: 7, height: 7, borderRadius: 4 },
    catChipText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },

    // Lista agrupada
    listContent: { paddingHorizontal: SPACING.md, paddingBottom: 88, paddingTop: SPACING.sm },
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
      ...font('bold'),
    },
    sectionTotal: {
      color: C.textMuted,
      fontSize: FONTS.sizes.xs,
      ...font('semibold'),
      fontVariant: ['tabular-nums'],
    },

    emptyBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: SPACING.xxl,
      gap: SPACING.sm,
    },
    emptyAction: { marginTop: SPACING.md },
    deleteHint: { color: C.textMuted, fontSize: FONTS.sizes.xs, textAlign: 'center', marginBottom: SPACING.xs, ...font('regular') },
    emptyTitle: { color: C.textSecondary, fontSize: FONTS.sizes.lg, ...font('bold') },
    emptySubtext: { color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center', ...font('regular') },
  });
}

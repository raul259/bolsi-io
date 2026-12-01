import React, { useMemo, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Dimensions, LayoutChangeEvent,
} from 'react-native';
import { showToast, showUndoToast } from '../components/AppToast';
import { shareText } from '../utils/shareText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BarChart } from 'react-native-gifted-charts';
import { format, subMonths } from 'date-fns';
import { es } from 'date-fns/locale';

import { SPACING, FONTS, BORDER_RADIUS, LABEL_TEXT, ColorScheme, font } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useBreakpoint, useContentWidthStyle } from '../hooks/useBreakpoint';
import Button from '../components/Button';
import { useAccountStore } from '../store/accountStore';
import { getCategoryById } from '../constants/categories';
import { formatCurrency, formatCompact } from '../utils/formatters';
import { AccountEntry } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Period = 'mes' | 'trimestre' | 'año';

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: 'mes', label: 'Este mes' },
  { value: 'trimestre', label: '3 meses' },
  { value: 'año', label: '12 meses' },
];

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function groupEntriesByDate(entries: AccountEntry[]): Array<{ label: string; entries: AccountEntry[] }> {
  const today = format(new Date(), 'yyyy-MM-dd');
  const yesterdayStr = format(new Date(Date.now() - 86400000), 'yyyy-MM-dd');

  const map: Record<string, AccountEntry[]> = {};
  for (const e of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
    const key = e.date.slice(0, 10);
    if (!map[key]) map[key] = [];
    map[key].push(e);
  }

  return Object.entries(map).map(([date, items]) => {
    let label = date;
    if (date === today) label = 'Hoy';
    else if (date === yesterdayStr) label = 'Ayer';
    else {
      try {
        label = format(new Date(date + 'T00:00:00'), "d 'de' MMMM", { locale: es });
      } catch { }
    }
    return { label, entries: items };
  });
}

export default function AccountScreen() {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const navigation = useNavigation<any>();
  const bp = useBreakpoint();
  const isDesktop = bp === 'desktop';
  const contentWidth = useContentWidthStyle();
  const listWidthStyle = [contentWidth, isDesktop && { maxWidth: 760 }];
  const [chartCardWidth, setChartCardWidth] = useState<number | null>(null);
  const onChartLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    setChartCardWidth((prev) => (prev === w ? prev : w));
  };
  const chartWidth = chartCardWidth != null ? chartCardWidth - SPACING.md * 2 : SCREEN_WIDTH - SPACING.md * 4;

  const [period, setPeriod] = useState<Period>('mes');
  const { entries, deleteEntry, restoreEntry, getMonthSummary, getBalanceEvolution, getEntriesByMonth } = useAccountStore();

  const currentMonth = format(new Date(), 'yyyy-MM');
  const summary = useMemo(() => getMonthSummary(currentMonth), [currentMonth, entries]);

  const evolution = useMemo(() => {
    const n = period === 'mes' ? 6 : period === 'trimestre' ? 3 : 12;
    return getBalanceEvolution(n);
  }, [period, entries]);

  const listEntries = useMemo(() => {
    if (period === 'mes') return getEntriesByMonth(currentMonth);
    const n = period === 'trimestre' ? 3 : 12;
    const cutoff = format(subMonths(new Date(), n - 1), 'yyyy-MM');
    return entries.filter((e) => e.date.slice(0, 7) >= cutoff);
  }, [period, entries, currentMonth]);

  const grouped = useMemo(() => groupEntriesByDate(listEntries), [listEntries]);

  const barData = useMemo(() => {
    const ingressData = evolution.map((m) => ({
      value: m.ingresos,
      label: m.label.slice(0, 3),
      frontColor: COLORS.success,
      spacing: 2,
      barWidth: period === 'año' ? 10 : 16,
    }));
    const gastosData = evolution.map((m) => ({
      value: m.gastos,
      frontColor: COLORS.danger,
      barWidth: period === 'año' ? 10 : 16,
      spacing: period === 'año' ? 6 : 12,
    }));
    // interleave: ingreso, gasto, ingreso, gasto...
    const result: any[] = [];
    for (let i = 0; i < ingressData.length; i++) {
      result.push(ingressData[i]);
      result.push(gastosData[i]);
    }
    return result;
  }, [evolution, COLORS, period]);

  const maxBar = Math.max(...evolution.flatMap((m) => [m.ingresos, m.gastos]), 1);

  const handleDelete = useCallback((entry: AccountEntry) => {
    const copia = { ...entry };
    deleteEntry(entry.id);
    showUndoToast('Movimiento eliminado', () => restoreEntry(copia));
  }, [deleteEntry, restoreEntry]);

  const handleExportCSV = useCallback(() => {
    const header = 'Fecha,Tipo,Descripcion,Categoria,Importe,Metodo,Recurrente';
    const rows = [...entries]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((e) => {
        const cat = getCategoryById(e.categoryId);
        return [
          e.date,
          e.type === 'ingreso' ? 'Ingreso' : 'Gasto',
          `"${e.description.replace(/"/g, '""')}"`,
          cat?.name ?? e.categoryId,
          e.amount.toFixed(2),
          e.paymentMethod ?? '',
          e.isRecurring ? 'Si' : 'No',
        ].join(',');
      });
    const csv = [header, ...rows].join('\n');
    shareText({
      title: 'Libro de cuentas Bolsi.io',
      message: csv,
      filename: `bolsi-cuentas-${currentMonth}.csv`,
      mimeType: 'text/csv',
    }).then((result) => {
      if (result === 'downloaded') showToast('CSV descargado');
      else if (result === 'copied') showToast('CSV copiado al portapapeles');
      else if (result === 'failed') showToast('No se pudo exportar', 'error');
    });
  }, [entries, currentMonth]);

  const balanceColor = summary.balance >= 0 ? COLORS.success : COLORS.danger;
  const balanceSign = summary.balance >= 0 ? '+' : '';

  const balanceEl = (
    <View style={[styles.balanceCard, isDesktop && styles.balanceCardDesktop]}>
      <Text style={styles.balanceLabel}>{capitalize(format(new Date(), "MMMM yyyy", { locale: es }))}</Text>
      <Text style={[styles.balanceAmount, { color: balanceColor }]}>
        {balanceSign}{formatCurrency(summary.balance)}
      </Text>
      <View style={styles.balanceRow}>
        <View style={styles.balanceItem}>
          <View style={[styles.balanceDot, { backgroundColor: COLORS.success }]} />
          <Text style={styles.balanceItemLabel}>Ingresos</Text>
          <Text style={[styles.balanceItemAmount, { color: COLORS.success }]}>
            +{formatCurrency(summary.totalIngresos)}
          </Text>
        </View>
        <View style={styles.balanceSep} />
        <View style={styles.balanceItem}>
          <View style={[styles.balanceDot, { backgroundColor: COLORS.danger }]} />
          <Text style={styles.balanceItemLabel}>Gastos</Text>
          <Text style={[styles.balanceItemAmount, { color: COLORS.danger }]}>
            -{formatCurrency(summary.totalGastos)}
          </Text>
        </View>
      </View>
    </View>
  );

  const periodEl = (
    <View style={styles.periodRow}>
      {PERIOD_OPTIONS.map((opt) => (
        <TouchableOpacity
          key={opt.value}
          style={[styles.periodChip, period === opt.value && styles.periodChipActive]}
          onPress={() => setPeriod(opt.value)}
        >
          <Text style={[styles.periodText, period === opt.value && styles.periodTextActive]}>
            {opt.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const chartEl = (
    <View style={[styles.card, isDesktop && styles.chartCardDesktop]} onLayout={onChartLayout}>
      <Text style={styles.cardTitle}>Ingresos vs Gastos</Text>
      <View style={styles.chartLegend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
          <Text style={styles.legendText}>Ingresos</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.danger }]} />
          <Text style={styles.legendText}>Gastos</Text>
        </View>
      </View>
      {barData.length === 0 || evolution.every((m) => m.ingresos === 0 && m.gastos === 0) ? (
        <Text style={styles.noData}>Sin movimientos en este periodo</Text>
      ) : (
        <BarChart
          data={barData}
          width={chartWidth}
          height={160}
          noOfSections={4}
          yAxisColor="transparent"
          xAxisColor={COLORS.border}
          xAxisLabelTextStyle={styles.axisLabel}
          yAxisTextStyle={styles.axisLabel}
          formatYLabel={(v) => {
            const n = parseFloat(v);
            if (n >= 1000) return `${Math.round(n / 1000)}K`;
            return `${Math.round(n)}`;
          }}
          hideRules
          barBorderRadius={4}
          maxValue={maxBar * 1.2}
          labelWidth={period === 'año' ? 24 : 36}
        />
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, ...listWidthStyle]}>
        <Text style={styles.title}>Libro de cuentas</Text>
        <Button
          title="Exportar"
          icon="download-outline"
          variant="secondary"
          size="sm"
          onPress={handleExportCSV}
          accessibilityLabel="Exportar libro de cuentas a CSV"
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={listWidthStyle}>
        {isDesktop ? (
          <>
            {periodEl}
            <View style={styles.topRowDesktop}>
              {balanceEl}
              {chartEl}
            </View>
          </>
        ) : (
          <>
            {balanceEl}
            {periodEl}
            {chartEl}
          </>
        )}

        {/* Evolucion del balance acumulado */}
        {evolution.some((m) => m.balance !== 0) && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Evolucion del balance</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.evolutionRow}>
                {evolution.map((m, i) => {
                  const isPos = m.balance >= 0;
                  return (
                    <View key={m.month} style={styles.evolutionItem}>
                      <Text style={[styles.evolutionBalance, { color: isPos ? COLORS.success : COLORS.danger }]}>
                        {isPos ? '+' : ''}{formatCompact(m.balance)}
                      </Text>
                      <Text style={styles.evolutionLabel}>{m.label}</Text>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}

        {/* Lista de movimientos */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Movimientos</Text>
          <Text style={styles.listCount}>{listEntries.length} entradas</Text>
        </View>

        {grouped.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="wallet-outline" size={48} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Sin movimientos</Text>
            <Text style={styles.emptyText}>
              Pulsa el botón + para registrar tu primer ingreso o gasto.
            </Text>
            <View style={styles.emptyActions}>
              <Button
                title="Añadir ingreso"
                variant="success"
                size="sm"
                icon="add"
                onPress={() => navigation.navigate('AddEntry', { type: 'ingreso' })}
              />
              <Button
                title="Añadir gasto"
                variant="danger"
                size="sm"
                icon="remove"
                onPress={() => navigation.navigate('AddEntry', { type: 'gasto' })}
              />
            </View>
          </View>
        ) : (
          <>
          <Text style={styles.longPressHint}>Mantén pulsado un movimiento para borrarlo</Text>
          {grouped.map(({ label, entries: dayEntries }) => (
            <View key={label}>
              <Text style={styles.dateSectionLabel}>{label}</Text>
              {dayEntries.map((entry) => {
                const cat = getCategoryById(entry.categoryId);
                const isIngreso = entry.type === 'ingreso';
                return (
                  <TouchableOpacity
                    key={entry.id}
                    style={styles.entryRow}
                    onPress={() => navigation.navigate('AddEntry', { entryId: entry.id })}
                    onLongPress={() => handleDelete(entry)}
                    activeOpacity={0.7}
                    accessibilityHint="Mantén pulsado para borrar"
                  >
                    <View style={[styles.entryIcon, { backgroundColor: (cat?.color ?? COLORS.primary) + '1F' }]}>
                      <Ionicons
                        name={(cat?.icon ?? 'ellipsis-horizontal-circle') as any}
                        size={20}
                        color={cat?.color ?? COLORS.primary}
                      />
                    </View>
                    <View style={styles.entryInfo}>
                      <Text style={styles.entryDesc} numberOfLines={1}>{entry.description}</Text>
                      <Text style={styles.entryCat} numberOfLines={1}>
                        {cat?.name ?? entry.categoryId}
                        {entry.paymentMethod ? ` · ${entry.paymentMethod}` : ''}
                        {entry.isRecurring ? ' · Fijo' : ''}
                      </Text>
                    </View>
                    <Text style={[styles.entryAmount, { color: isIngreso ? COLORS.success : COLORS.danger }]}>
                      {isIngreso ? '+' : '-'}{formatCurrency(entry.amount)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
          </>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* FAB split: ingreso y gasto */}
      <View style={styles.fabContainer}>
        <TouchableOpacity
          style={[styles.fabSide, { backgroundColor: COLORS.danger }]}
          onPress={() => navigation.navigate('AddEntry', { type: 'gasto' })}
        >
          <Ionicons name="arrow-down" size={20} color={COLORS.onPrimary} />
          <Text style={styles.fabLabel}>Gasto</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.fabSide, { backgroundColor: COLORS.success }]}
          onPress={() => navigation.navigate('AddEntry', { type: 'ingreso' })}
        >
          <Ionicons name="arrow-up" size={20} color={COLORS.onPrimary} />
          <Text style={styles.fabLabel}>Ingreso</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
    },
    title: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, ...font('heavy') },
    topRowDesktop: { flexDirection: 'row', gap: SPACING.md, paddingHorizontal: SPACING.md, marginBottom: SPACING.md },
    balanceCardDesktop: { flex: 1, margin: 0, justifyContent: 'center' },
    chartCardDesktop: { flex: 1, margin: 0 },
    balanceCard: {
      backgroundColor: C.bgCard, borderRadius: BORDER_RADIUS.md,
      borderWidth: 1, borderColor: C.border,
      marginHorizontal: SPACING.md, marginBottom: SPACING.md,
      padding: SPACING.md, alignItems: 'center',
    },
    balanceLabel: { ...LABEL_TEXT, color: C.textMuted, marginBottom: 4 },
    balanceAmount: { fontSize: FONTS.sizes.xxxl, ...font('bold'), fontVariant: ['tabular-nums'], letterSpacing: -1, marginBottom: SPACING.md },
    balanceRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
    balanceItem: { flex: 1, alignItems: 'center', gap: 2 },
    balanceSep: { width: 1, height: 36, backgroundColor: C.border },
    balanceDot: { width: 8, height: 8, borderRadius: 4 },
    balanceItemLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    balanceItemAmount: { fontSize: FONTS.sizes.md, ...font('bold'), fontVariant: ['tabular-nums'] },
    periodRow: {
      flexDirection: 'row', paddingHorizontal: SPACING.md, gap: SPACING.xs, marginBottom: SPACING.md,
    },
    periodChip: {
      flex: 1, alignItems: 'center', backgroundColor: 'transparent', borderRadius: BORDER_RADIUS.md,
      paddingVertical: SPACING.xs + 2, borderWidth: 1, borderColor: C.border,
    },
    periodChipActive: { backgroundColor: C.textPrimary, borderColor: C.textPrimary },
    periodText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    periodTextActive: { color: C.bg, ...font('bold') },
    card: {
      backgroundColor: C.bgCard, borderRadius: BORDER_RADIUS.md,
      borderWidth: 1, borderColor: C.border,
      padding: SPACING.md, marginHorizontal: SPACING.md, marginBottom: SPACING.md,
    },
    cardTitle: { color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('bold'), marginBottom: SPACING.sm },
    chartLegend: { flexDirection: 'row', gap: SPACING.md, marginBottom: SPACING.sm },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendText: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    noData: { color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center', paddingVertical: SPACING.lg, ...font('regular') },
    axisLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    evolutionRow: { flexDirection: 'row', gap: SPACING.md, paddingBottom: SPACING.xs },
    evolutionItem: { alignItems: 'center', minWidth: 64 },
    evolutionBalance: { fontSize: FONTS.sizes.sm, ...font('bold'), fontVariant: ['tabular-nums'] },
    evolutionLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, marginTop: 2, ...font('regular') },
    listHeader: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: SPACING.md, marginBottom: SPACING.xs,
    },
    listTitle: { color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('bold') },
    listCount: { color: C.textMuted, fontSize: FONTS.sizes.sm, ...font('regular') },
    dateSectionLabel: {
      ...LABEL_TEXT, color: C.textMuted,
      paddingHorizontal: SPACING.md, marginTop: SPACING.sm, marginBottom: SPACING.xs,
    },
    entryRow: {
      flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
      marginHorizontal: SPACING.md, paddingVertical: SPACING.sm + 2,
      borderBottomWidth: 1, borderBottomColor: C.border,
    },
    entryIcon: {
      width: 40, height: 40, borderRadius: BORDER_RADIUS.md,
      alignItems: 'center', justifyContent: 'center',
    },
    entryInfo: { flex: 1 },
    entryDesc: { color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('medium') },
    entryCat: { color: C.textMuted, fontSize: FONTS.sizes.xs, marginTop: 1, ...font('regular') },
    entryAmount: { fontSize: FONTS.sizes.md, ...font('semibold'), fontVariant: ['tabular-nums'] },
    emptyState: { alignItems: 'center', paddingVertical: SPACING.xxl, gap: SPACING.sm },
    emptyTitle: { color: C.textSecondary, fontSize: FONTS.sizes.lg, ...font('bold') },
    emptyText: { color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center', paddingHorizontal: SPACING.xl, ...font('regular') },
    emptyActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
    longPressHint: {
      color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular'),
      paddingHorizontal: SPACING.md, marginBottom: SPACING.xs,
    },
    fabContainer: {
      position: 'absolute', bottom: SPACING.lg, right: SPACING.md,
      flexDirection: 'row', gap: SPACING.sm,
    },
    fabSide: {
      flexDirection: 'row', alignItems: 'center', gap: SPACING.xs,
      paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm + 2,
      borderRadius: BORDER_RADIUS.md,
    },
    fabLabel: { color: C.onPrimary, ...font('bold'), fontSize: FONTS.sizes.sm },
  });
}

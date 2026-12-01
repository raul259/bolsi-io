import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Button from '../components/Button';
import { PieChart, BarChart } from 'react-native-gifted-charts';
import { format, subMonths } from 'date-fns';
import { es } from 'date-fns/locale';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, font } from '../constants/theme';
import FloatingAddButton from '../components/FloatingAddButton';
import { useColors } from '../hooks/useColors';
import { useBreakpoint, useContentWidthStyle } from '../hooks/useBreakpoint';
import { useExpenseStore } from '../store/expenseStore';
import { getCategoryById } from '../constants/categories';
import { formatCompact } from '../utils/formatters';
import { groupByWeek } from '../utils/calculations';
import { ChartPeriod } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function formatAxisLabel(label: string): string {
  const n = parseFloat(label);
  if (isNaN(n)) return label;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return `${Math.round(n)}`;
}

const PERIOD_OPTIONS: { value: ChartPeriod; label: string }[] = [
  { value: 'mes', label: 'Este mes' },
  { value: 'trimestre', label: '3 meses' },
  { value: 'año', label: '12 meses' },
];

export default function ChartsScreen() {
  const COLORS = useColors();
  const navigation = useNavigation<any>();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);

  const bp = useBreakpoint();
  const isDesktop = bp === 'desktop';
  const contentWidth = useContentWidthStyle();
  const [barCardWidth, setBarCardWidth] = useState<number | null>(null);
  const onBarCardLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    setBarCardWidth((prev) => (prev === w ? prev : w));
  };
  const barChartWidth = barCardWidth != null ? barCardWidth - SPACING.md * 2 : SCREEN_WIDTH - SPACING.md * 4;
  const gridStyle = isDesktop ? styles.grid : undefined;
  const gridCard = isDesktop ? styles.gridCard : undefined;

  const [period, setPeriod] = useState<ChartPeriod>('mes');
  const [selectedSlice, setSelectedSlice] = useState<string | null>(null);
  const { expenses, getMonthSummary, getTotalByMonth } = useExpenseStore();

  const currentMonth = format(new Date(), 'yyyy-MM');

  const summary = useMemo(() => getMonthSummary(currentMonth), [currentMonth, expenses]);

  const pieData = useMemo(() => {
    const total = Object.values(summary.byCategory).reduce((s, v) => s + v, 0);
    const entries = Object.entries(summary.byCategory)
      .filter(([_, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);

    const main: { value: number; color: string; label: string; categoryId: string }[] = [];
    let othersTotal = 0;
    for (const [categoryId, amount] of entries) {
      const pct = total > 0 ? amount / total : 0;
      if (pct < 0.02 && main.length >= 1) {
        othersTotal += amount;
      } else {
        const cat = getCategoryById(categoryId);
        main.push({ value: amount, color: cat?.color ?? COLORS.textMuted, label: cat?.name ?? categoryId, categoryId });
      }
    }
    if (othersTotal > 0) {
      main.push({ value: othersTotal, color: COLORS.textMuted, label: 'Otros', categoryId: '__others__' });
    }
    return main;
  }, [summary, COLORS.textMuted]);

  const barData = useMemo(() => {
    if (period === 'mes') {
      const monthExpenses = expenses.filter((e) => e.date.startsWith(currentMonth));
      return groupByWeek(monthExpenses).map((w) => ({
        value: w.total,
        label: w.week.replace('Semana ', 'S'),
        frontColor: COLORS.primary,
      }));
    }
    const months = period === 'trimestre' ? 3 : 12;
    return Array.from({ length: months }, (_, i) => {
      const date = subMonths(new Date(), months - 1 - i);
      const month = format(date, 'yyyy-MM');
      const total = getTotalByMonth(month);
      const label = format(date, 'MMM', { locale: es });
      return { value: total, label, frontColor: COLORS.primary };
    });
  }, [period, COLORS.primary, expenses]);

  const totalPie = pieData.reduce((s, d) => s + d.value, 0);
  const maxBar = Math.max(...barData.map((d) => d.value), 1);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.header, contentWidth]}>
        <Text style={styles.title}>Graficas</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={contentWidth}>
        {/* Selector de periodo */}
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

        <View style={gridStyle}>
        {/* Grafica de barras */}
        <View style={[styles.card, gridCard]} onLayout={onBarCardLayout}>
          <Text style={styles.cardTitle}>
            {period === 'mes' ? 'Desglose semanal' : 'Evolucion mensual'}
          </Text>
          {barData.every((d) => d.value === 0) ? (
            <View>
              <Text style={styles.noData}>Sin datos para mostrar</Text>
              <View style={styles.emptyAction}>
                <Button title="Añadir gasto" icon="add" size="sm" onPress={() => navigation.navigate('AddExpense')} />
              </View>
            </View>
          ) : (
            <BarChart
              data={barData}
              width={barChartWidth}
              height={180}
              barWidth={barData.length > 6 ? 20 : 36}
              spacing={barData.length > 6 ? 8 : 16}
              roundedTop
              noOfSections={4}
              yAxisColor="transparent"
              xAxisColor={COLORS.border}
              xAxisLabelTextStyle={styles.axisLabel}
              yAxisTextStyle={styles.axisLabel}
              formatYLabel={formatAxisLabel}
              hideRules
              barBorderRadius={BORDER_RADIUS.sm}
              maxValue={maxBar * 1.2}
              labelWidth={barData.length > 6 ? 28 : 40}
            />
          )}
        </View>

        {/* Grafica de tarta */}
        <View style={[styles.card, gridCard]}>
          <Text style={styles.cardTitle}>
            Por categoria — {format(new Date(), 'MMMM', { locale: es })}
          </Text>
          {pieData.length === 0 ? (
            <View>
              <Text style={styles.noData}>Sin gastos este mes</Text>
              <View style={styles.emptyAction}>
                <Button title="Añadir gasto" icon="add" size="sm" onPress={() => navigation.navigate('AddExpense')} />
              </View>
            </View>
          ) : (
            <>
              <View style={styles.pieContainer}>
                <PieChart
                  data={pieData}
                  donut
                  radius={100}
                  innerRadius={62}
                  centerLabelComponent={() => (
                    <View style={styles.pieCenter}>
                      <Text style={styles.pieCenterAmount}>
                        {formatCompact(selectedSlice
                          ? pieData.find((d) => d.categoryId === selectedSlice)?.value ?? totalPie
                          : totalPie)}
                      </Text>
                      <Text style={styles.pieCenterLabel}>
                        {selectedSlice ? getCategoryById(selectedSlice)?.name ?? '' : 'Total'}
                      </Text>
                    </View>
                  )}
                  onPress={(item: any) => {
                    setSelectedSlice(selectedSlice === item.categoryId ? null : item.categoryId);
                  }}
                />
              </View>

              {/* Leyenda */}
              <View style={styles.legend}>
                {pieData.map((item) => (
                  <TouchableOpacity
                    key={item.categoryId}
                    style={styles.legendItem}
                    onPress={() =>
                      setSelectedSlice(selectedSlice === item.categoryId ? null : item.categoryId)
                    }
                  >
                    <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                    <Text style={styles.legendLabel} numberOfLines={1}>{item.label}</Text>
                    <Text style={styles.legendAmount}>{formatCompact(item.value)}</Text>
                    <Text style={styles.legendPercent}>
                      {totalPie > 0 ? `${((item.value / totalPie) * 100).toFixed(0)}%` : '0%'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
        </View>

        {/* Top categorias */}
        <View style={[styles.card, isDesktop && styles.gridCardFull]}>
          <Text style={styles.cardTitle}>Top gastos del mes</Text>
          {pieData.slice(0, 5).map((item, index) => (
            <View key={item.categoryId} style={styles.topItem}>
              <Text style={styles.topRank}>#{index + 1}</Text>
              <View style={[styles.topDot, { backgroundColor: item.color }]} />
              <Text style={styles.topLabel}>{item.label}</Text>
              <View style={styles.topBarWrapper}>
                <View
                  style={[
                    styles.topBar,
                    {
                      width: `${(item.value / (pieData[0]?.value || 1)) * 100}%`,
                      backgroundColor: item.color,
                    },
                  ]}
                />
              </View>
              <Text style={styles.topAmount}>{formatCompact(item.value)}</Text>
            </View>
          ))}
        </View>

        </View>

        <View style={{ height: 88 }} />
      </ScrollView>
      <FloatingAddButton />
    </SafeAreaView>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
    title: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, ...font('heavy') },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: SPACING.md },
    gridCard: { width: '49%', marginHorizontal: 0 },
    gridCardFull: { width: '100%', marginHorizontal: 0 },
    periodRow: {
      flexDirection: 'row',
      paddingHorizontal: SPACING.md,
      gap: SPACING.xs,
      marginBottom: SPACING.md,
    },
    periodChip: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: 'transparent',
      borderRadius: BORDER_RADIUS.md,
      paddingVertical: SPACING.xs + 2,
      borderWidth: 1,
      borderColor: C.border,
    },
    periodChipActive: { backgroundColor: C.textPrimary, borderColor: C.textPrimary },
    periodText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    periodTextActive: { color: C.bg, ...font('bold') },
    card: {
      backgroundColor: C.bgCard,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.md,
      marginHorizontal: SPACING.md,
      marginBottom: SPACING.md,
    },
    cardTitle: {
      color: C.textPrimary,
      fontSize: FONTS.sizes.md,
      ...font('bold'),
      marginBottom: SPACING.md,
      textTransform: 'capitalize',
    },
    noData: { color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center', paddingVertical: SPACING.lg, ...font('regular') },
    emptyAction: { alignItems: 'center', marginTop: SPACING.md },
    axisLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    pieContainer: { alignItems: 'center', marginBottom: SPACING.md },
    pieCenter: { alignItems: 'center' },
    pieCenterAmount: { color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold'), fontVariant: ['tabular-nums'] },
    pieCenterLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, textAlign: 'center', ...font('regular') },
    legend: { gap: SPACING.xs },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      paddingVertical: 4,
    },
    legendDot: { width: 10, height: 10, borderRadius: 5 },
    legendLabel: { flex: 1, color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    legendAmount: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('semibold'), fontVariant: ['tabular-nums'], marginRight: 8 },
    legendPercent: { color: C.textMuted, fontSize: FONTS.sizes.xs, width: 36, textAlign: 'right', ...font('regular'), fontVariant: ['tabular-nums'] },
    topItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.xs,
      marginBottom: SPACING.xs,
    },
    topRank: { color: C.textMuted, fontSize: FONTS.sizes.xs, width: 22, ...font('regular') },
    topDot: { width: 8, height: 8, borderRadius: 4 },
    topLabel: { color: C.textSecondary, fontSize: FONTS.sizes.sm, width: 110, ...font('regular') },
    topBarWrapper: {
      flex: 1,
      height: 6,
      backgroundColor: C.bgCardLight,
      borderRadius: 3,
      overflow: 'hidden',
    },
    topBar: { height: 6, borderRadius: 3 },
    topAmount: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('semibold'), width: 70, textAlign: 'right', fontVariant: ['tabular-nums'] },
  });
}

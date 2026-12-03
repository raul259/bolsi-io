import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, font } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useCurrency } from '../hooks/useCurrency';
import { Category } from '../types';
import { formatCurrency } from '../utils/formatters';

interface BudgetUsage {
  budget: number;
  spent: number;
  percent: number;
  isOver: boolean;
  isAlert: boolean;
}

interface Props {
  category: Category;
  usage: BudgetUsage;
  title?: string; // sustituye al nombre de la categoria (p. ej. presupuesto general)
}

export default function BudgetProgress({ category, usage, title }: Props) {
  const COLORS = useColors();
  useCurrency();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);

  const barColor = usage.isOver ? COLORS.danger : usage.isAlert ? COLORS.warning : COLORS.primary;
  const clampedPercent = Math.min(usage.percent, 100);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.left}>
          <View style={[styles.iconBox, { backgroundColor: category.color + '22' }]}>
            <Ionicons name={category.icon as any} size={16} color={category.color} />
          </View>
          <Text style={styles.categoryName}>{title ?? category.name}</Text>
        </View>
        <View style={styles.right}>
          {usage.isOver && <Ionicons name="warning" size={14} color={COLORS.danger} />}
          <Text style={[styles.percentText, { color: barColor }]}>
            {usage.percent.toFixed(0)}%
          </Text>
        </View>
      </View>

      <View style={styles.barWrapper}>
        <View style={[styles.bar, { width: `${clampedPercent}%`, backgroundColor: barColor }]} />
      </View>

      <View style={styles.footer}>
        <Text style={styles.spentText}>{formatCurrency(usage.spent)} gastado</Text>
        <Text style={styles.budgetText}>de {formatCurrency(usage.budget)}</Text>
      </View>
    </View>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      borderColor: C.border,
      padding: SPACING.sm + 4,
      marginBottom: SPACING.xs,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: SPACING.xs,
    },
    left: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    right: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    iconBox: {
      width: 28,
      height: 28,
      borderRadius: BORDER_RADIUS.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    categoryName: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('semibold') },
    percentText: { fontSize: FONTS.sizes.sm, ...font('bold'), fontVariant: ['tabular-nums'] },
    barWrapper: {
      height: 6,
      backgroundColor: C.bgCardLight,
      borderRadius: BORDER_RADIUS.sm,
      overflow: 'hidden',
      marginBottom: 6,
    },
    bar: { height: 6, borderRadius: BORDER_RADIUS.sm },
    footer: { flexDirection: 'row', justifyContent: 'space-between' },
    spentText: { color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular'), fontVariant: ['tabular-nums'] },
    budgetText: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular'), fontVariant: ['tabular-nums'] },
  });
}

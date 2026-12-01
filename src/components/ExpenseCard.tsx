import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { appAlert } from './AppAlert';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { Expense } from '../types';
import { getCategoryById } from '../constants/categories';
import { formatCurrency } from '../utils/formatters';

interface Props {
  expense: Expense;
  onDelete?: () => void;
  onPress?: () => void;
}

export default function ExpenseCard({ expense, onDelete, onPress }: Props) {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const category = getCategoryById(expense.categoryId);
  const subcategory = expense.subcategoryId
    ? category?.subcategories?.find((s) => s.id === expense.subcategoryId)
    : null;

  const handleLongPress = () => {
    if (!onDelete) return;
    appAlert(
      'Eliminar gasto',
      `¿Eliminar "${expense.description}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: onDelete },
      ]
    );
  };

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      onLongPress={handleLongPress}
      accessibilityHint={onDelete ? 'Mantén pulsado para borrar' : undefined}
      activeOpacity={0.8}
    >
      <View style={[styles.iconBox, { backgroundColor: (category?.color ?? COLORS.textMuted) + '22' }]}>
        <Ionicons
          name={(category?.icon ?? 'ellipsis-horizontal') as any}
          size={20}
          color={category?.color ?? COLORS.textMuted}
        />
      </View>

      <View style={styles.info}>
        <Text style={styles.description} numberOfLines={1}>{expense.description}</Text>
        <Text style={styles.categoryName} numberOfLines={1}>
          {subcategory ? `${category?.name} · ${subcategory.name}` : (category?.name ?? expense.categoryId)}
          {expense.isRecurring && <Text style={styles.recurringBadge}> · Fijo</Text>}
        </Text>
      </View>

      <View style={styles.right}>
        <Text style={styles.amount}>-{formatCurrency(expense.amount)}</Text>
        <Text style={styles.date}>
          {format(parseISO(expense.date), 'd MMM', { locale: es })}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.lg,
      padding: SPACING.sm + 4,
      marginBottom: SPACING.xs,
      gap: SPACING.sm,
    },
    iconBox: {
      width: 44,
      height: 44,
      borderRadius: BORDER_RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    info: { flex: 1, gap: 2 },
    description: { color: C.textPrimary, fontSize: FONTS.sizes.md, fontWeight: FONTS.weights.semibold },
    categoryName: { color: C.textMuted, fontSize: FONTS.sizes.xs },
    recurringBadge: { color: C.primary, fontSize: FONTS.sizes.xs },
    right: { alignItems: 'flex-end', gap: 2 },
    amount: { color: C.danger, fontSize: FONTS.sizes.md, fontWeight: FONTS.weights.bold },
    date: { color: C.textMuted, fontSize: FONTS.sizes.xs },
  });
}

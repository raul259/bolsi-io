import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, Switch, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, font, categoryTint } from '../constants/theme';
import { CATEGORIES } from '../constants/categories';
import { useColors } from '../hooks/useColors';
import { useCurrency } from '../hooks/useCurrency';
import { formatCurrency } from '../utils/formatters';
import {
  MonthlyTable,
  MonthlyImportConfig,
  buildMonthlyExpenses,
} from '../utils/importParser';

interface Props {
  tables: MonthlyTable[];
  config: MonthlyImportConfig;
  onChange: (config: MonthlyImportConfig) => void;
  remembered: boolean[];           // por tabla: formato recordado
  onForget: (tableIndex: number) => void;
}

// Configuracion de importacion de tablas mensuales (filas = meses, columnas = conceptos)
export default function MonthlyImportPanel({ tables, config, onChange, remembered, onForget }: Props) {
  const COLORS = useColors();
  useCurrency();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  // Selector de categoria abierto: "tabla-columna"
  const [openKey, setOpenKey] = useState<string | null>(null);

  const expenses = useMemo(() => buildMonthlyExpenses(tables, config).expenses, [tables, config]);
  const total = expenses.reduce((s, e) => s + e.amount, 0);

  const updateTable = (ti: number, patch: Partial<MonthlyImportConfig['tables'][number]>) => {
    onChange({
      ...config,
      tables: config.tables.map((t, i) => (i === ti ? { ...t, ...patch } : t)),
    });
  };

  return (
    <View style={styles.box}>
      <View style={styles.titleRow}>
        <Ionicons name="grid-outline" size={18} color={COLORS.primary} />
        <Text style={styles.title}>Tabla mensual detectada</Text>
      </View>

      <View style={styles.dayRow}>
        <Text style={styles.fieldLabel}>Día del mes</Text>
        <TextInput
          style={[styles.input, { width: 64 }]}
          value={config.day > 0 ? String(config.day) : ''}
          onChangeText={(v) => onChange({ ...config, day: Math.min(parseInt(v.replace(/\D/g, ''), 10) || 0, 31) })}
          keyboardType="number-pad"
          maxLength={2}
          accessibilityLabel="Día del mes para las fechas importadas"
        />
      </View>

      {tables.map((t, ti) => {
        const cfg = config.tables[ti];
        if (!cfg) return null;
        return (
          <View key={ti} style={styles.tableBox}>
            <View style={styles.tableHeader}>
              <Text style={styles.tableTitle} numberOfLines={2}>
                {t.title || `Tabla ${ti + 1}`}
              </Text>
              <View style={styles.yearWrap}>
                <Text style={styles.fieldLabel}>Año</Text>
                <TextInput
                  style={[styles.input, { width: 72 }]}
                  value={cfg.year > 0 ? String(cfg.year) : ''}
                  onChangeText={(v) => updateTable(ti, { year: parseInt(v.replace(/\D/g, ''), 10) || 0 })}
                  keyboardType="number-pad"
                  maxLength={4}
                  accessibilityLabel={`Año de la tabla ${ti + 1}`}
                />
              </View>
            </View>

            {remembered[ti] && (
              <View style={styles.rememberRow}>
                <Ionicons name="bookmark-outline" size={14} color={COLORS.primary} />
                <Text style={styles.rememberText}>Formato recordado de tu última importación</Text>
                <TouchableOpacity
                  onPress={() => onForget(ti)}
                  accessibilityRole="button"
                  accessibilityLabel="Olvidar el formato recordado"
                  hitSlop={8}
                >
                  <Text style={styles.forgetText}>Olvidar</Text>
                </TouchableOpacity>
              </View>
            )}

            {t.columns.length === 0 && <Text style={styles.muted}>No hay columnas numéricas en esta tabla.</Text>}

            {t.columns.map((col, ci) => {
              const key = `${ti}-${ci}`;
              const cat = CATEGORIES.find((c) => c.id === cfg.categoryIds[ci]);
              const open = openKey === key;
              return (
                <View key={key} style={styles.colBlock}>
                  <View style={styles.colRow}>
                    <Switch
                      value={cfg.included[ci]}
                      onValueChange={(v) => updateTable(ti, { included: cfg.included.map((x, i) => (i === ci ? v : x)) })}
                      trackColor={{ false: COLORS.border, true: COLORS.primary + '80' }}
                      thumbColor={cfg.included[ci] ? COLORS.primary : COLORS.textMuted}
                      accessibilityLabel={`Incluir ${col.name}`}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.colName, !cfg.included[ci] && styles.off]} numberOfLines={1}>{col.name}</Text>
                      <Text style={styles.colTotal}>{formatCurrency(col.total)}</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.chip, !cfg.included[ci] && styles.off]}
                      onPress={() => setOpenKey(open ? null : key)}
                      accessibilityRole="button"
                      accessibilityLabel={`Categoría de ${col.name}: ${cat?.name ?? 'Otros'}`}
                    >
                      {cat && <Ionicons name={cat.icon as any} size={14} color={categoryTint(cat.color, COLORS)} />}
                      <Text style={styles.chipText} numberOfLines={1}>{cat?.name ?? 'Otros'}</Text>
                      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={COLORS.textMuted} />
                    </TouchableOpacity>
                  </View>
                  {open && (
                    <View style={styles.catGrid}>
                      {CATEGORIES.map((c) => {
                        const selected = c.id === cfg.categoryIds[ci];
                        return (
                          <TouchableOpacity
                            key={c.id}
                            style={[styles.catChip, selected && styles.catChipActive]}
                            onPress={() => {
                              updateTable(ti, { categoryIds: cfg.categoryIds.map((x, i) => (i === ci ? c.id : x)) });
                              setOpenKey(null);
                            }}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            accessibilityLabel={c.name}
                          >
                            <Ionicons
                              name={c.icon as any}
                              size={14}
                              color={selected ? COLORS.bg : categoryTint(c.color, COLORS)}
                            />
                            <Text style={[styles.catChipText, selected && { color: COLORS.bg }]}>{c.name}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        );
      })}

      <Text style={styles.summary}>
        Se crearán {expenses.length} gasto{expenses.length !== 1 ? 's' : ''} · total {formatCurrency(total)}
      </Text>
      <Text style={styles.muted}>
        Las filas de totales y las columnas de texto se ignoran. Revisa que no haya columnas que ya sumen otras para no contar dos veces.
      </Text>
    </View>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    box: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm + 4,
      marginTop: SPACING.md,
      gap: SPACING.sm,
      borderWidth: 1,
      borderColor: C.border,
    },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    title: { color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('bold') },
    dayRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
    fieldLabel: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    input: {
      backgroundColor: C.bg,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xs + 2,
      color: C.textPrimary,
      fontSize: FONTS.sizes.sm,
      textAlign: 'center',
      ...font('regular'),
    },
    tableBox: {
      borderTopWidth: 1,
      borderTopColor: C.border,
      paddingTop: SPACING.sm,
      gap: SPACING.xs,
    },
    tableHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
    tableTitle: { flex: 1, color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('semibold') },
    yearWrap: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    rememberRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, flexWrap: 'wrap' },
    rememberText: { color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular') },
    forgetText: { color: C.primary, fontSize: FONTS.sizes.xs, ...font('bold'), textDecorationLine: 'underline' },
    colBlock: { gap: SPACING.xs },
    colRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
    colName: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('regular') },
    colTotal: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular'), fontVariant: ['tabular-nums'] },
    off: { opacity: 0.45 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      maxWidth: 150,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xs,
    },
    chipText: { flexShrink: 1, color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular') },
    catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, paddingVertical: SPACING.xs },
    catChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xs,
    },
    catChipActive: { backgroundColor: C.textPrimary, borderColor: C.textPrimary },
    catChipText: { color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular') },
    summary: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('semibold'), marginTop: SPACING.xs },
    muted: { color: C.textMuted, fontSize: FONTS.sizes.xs, lineHeight: 16, ...font('regular') },
  });
}

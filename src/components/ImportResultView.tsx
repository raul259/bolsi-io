import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, font } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useCurrency } from '../hooks/useCurrency';
import { formatCurrency } from '../utils/formatters';
import { Discard } from '../utils/importParser';
import Button from './Button';

export interface ImportResult {
  added: number;
  total: number;
  discarded: Discard[];
  ignoredEmpty: number;
}

const MAX_SHOWN = 100;

// Informe final de la importacion: que se anadio y que no se pudo anadir
export default function ImportResultView({ result, onClose }: { result: ImportResult; onClose: () => void }) {
  const COLORS = useColors();
  useCurrency();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const shown = result.discarded.slice(0, MAX_SHOWN);
  const extra = result.discarded.length - shown.length;

  return (
    <View style={styles.wrap}>
      <View style={styles.box}>
        <View style={styles.row}>
          <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
          <Text style={[styles.strong, { color: COLORS.success }]}>
            Se han añadido {result.added} gasto{result.added !== 1 ? 's' : ''} · total {formatCurrency(result.total)}
          </Text>
        </View>
        {result.ignoredEmpty > 0 && (
          <Text style={styles.muted}>
            {result.ignoredEmpty} celda{result.ignoredEmpty !== 1 ? 's' : ''} vacía{result.ignoredEmpty !== 1 ? 's' : ''} o a 0 ignorada{result.ignoredEmpty !== 1 ? 's' : ''}
          </Text>
        )}
      </View>

      {result.discarded.length === 0 ? (
        <View style={styles.box}>
          <View style={styles.row}>
            <Ionicons name="checkmark-done" size={18} color={COLORS.success} />
            <Text style={styles.text}>Todo se ha importado correctamente</Text>
          </View>
        </View>
      ) : (
        <View style={styles.box}>
          <View style={styles.row}>
            <Ionicons name="warning-outline" size={18} color={COLORS.warning} />
            <Text style={[styles.strong, { color: COLORS.warning }]}>
              No se han podido añadir ({result.discarded.length})
            </Text>
          </View>
          {shown.map((d, i) => (
            <View key={i} style={styles.item}>
              <Text style={styles.itemLabel}>{d.label}</Text>
              <Text style={styles.itemReason}>{d.reason}</Text>
            </View>
          ))}
          {extra > 0 && <Text style={styles.muted}>y {extra} más</Text>}
        </View>
      )}

      <Button title="Cerrar" onPress={onClose} />
    </View>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    wrap: { gap: SPACING.md },
    box: {
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      borderColor: C.border,
      padding: SPACING.sm + 4,
      gap: SPACING.xs,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
    strong: { flex: 1, fontSize: FONTS.sizes.sm, ...font('semibold') },
    text: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('regular') },
    muted: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    item: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: SPACING.xs },
    itemLabel: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('regular') },
    itemReason: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
  });
}

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { format, parse, isValid, subDays } from 'date-fns';

import { SPACING, FONTS, BORDER_RADIUS, LABEL_TEXT, ColorScheme, font } from '../constants/theme';
import Button from '../components/Button';
import { showToast } from '../components/AppToast';
import { useColors } from '../hooks/useColors';
import { useCurrency } from '../hooks/useCurrency';
import { currencySymbol } from '../constants/currencies';
import { useBreakpoint, useContentWidthStyle } from '../hooks/useBreakpoint';
import { CATEGORIES } from '../constants/categories';
import { useExpenseStore } from '../store/expenseStore';
import { useVehicleStore } from '../store/vehicleStore';
import { Category, RecurrenceType } from '../types';

// Tamaños de los importes grandes (fuera de la escala de FONTS)
const AMOUNT_SIZE = 52;
const AMOUNT_SIZE_MEDIUM = 42;
const AMOUNT_SIZE_SMALL = 32;
const CURRENCY_SIZE = 36;

const RECURRENCE_OPTIONS: { value: RecurrenceType; label: string }[] = [
  { value: 'ninguna', label: 'Sin repeticion' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'mensual', label: 'Mensual' },
  { value: 'anual', label: 'Anual' },
];

const DATE_FMT = 'dd/MM/yyyy';

// Normaliza d/M/yyyy a dd/MM/yyyy; devuelve el texto tal cual si no encaja
function normalizeDate(text: string): string {
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return text;
  return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`;
}

function parseValidDate(text: string): Date | null {
  const parsed = parse(text, DATE_FMT, new Date());
  if (!isValid(parsed) || format(parsed, DATE_FMT) !== text) return null;
  const year = parsed.getFullYear();
  if (year < 2000 || year > 2100) return null;
  return parsed;
}

export default function AddExpenseScreen() {
  const COLORS = useColors();
  const currency = useCurrency();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const bp = useBreakpoint();
  const contentWidth = useContentWidthStyle();
  const formWidth = [contentWidth, bp !== 'phone' && { maxWidth: 640 }];

  const navigation = useNavigation();
  const { addExpense } = useExpenseStore();
  const { getActiveVehicle } = useVehicleStore();
  const activeVehicle = getActiveVehicle();

  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  const [date, setDate] = useState(format(new Date(), 'dd/MM/yyyy'));
  const [recurrence, setRecurrence] = useState<RecurrenceType>('ninguna');
  const [notes, setNotes] = useState('');
  const [km, setKm] = useState('');
  const [liters, setLiters] = useState('');
  const [pricePerLiter, setPricePerLiter] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const currentMonth = useMemo(() => format(new Date(), 'yyyy-MM'), []);
  const isVehicleCategory = selectedCategory?.group === 'vehiculo';
  const parsedAmount = parseFloat(amount.replace(',', '.'));
  const amountValid = !isNaN(parsedAmount) && parsedAmount > 0;
  const categoryValid = selectedCategory !== null;
  const normalizedDate = normalizeDate(date);
  const parsedDate = parseValidDate(normalizedDate);
  const dateValid = parsedDate !== null;
  const canSave = amountValid && categoryValid && dateValid;
  const todayStr = format(new Date(), DATE_FMT);
  const yesterdayStr = format(subDays(new Date(), 1), DATE_FMT);

  const handleAmountChange = useCallback((v: string) => {
    // Solo dígitos y un separador decimal (coma o punto)
    const onlyValid = v.replace(/[^0-9.,]/g, '');
    const parts = onlyValid.split(/[.,]/);
    if (parts.length > 2) return; // rechazar segundo separador decimal
    // Máximo 2 decimales
    if (parts[1] !== undefined && parts[1].length > 2) return;
    setAmount(onlyValid);
  }, []);

  const handleSave = useCallback(() => {
    if (!canSave || !selectedCategory || !parsedDate) {
      setShowErrors(true);
      if (normalizedDate !== date) setDate(normalizedDate);
      showToast('Revisa los campos marcados', 'error');
      return;
    }

    const isoDate = format(parsedDate, 'yyyy-MM-dd');

    addExpense({
      amount: parsedAmount,
      categoryId: selectedCategory.id,
      subcategoryId: selectedSubcategory ?? undefined,
      description: description.trim() || selectedCategory.name,
      date: isoDate,
      recurrence,
      isRecurring: recurrence !== 'ninguna',
      notes: notes.trim() || undefined,
      vehicleData:
        isVehicleCategory && activeVehicle
          ? {
              km: km ? parseInt(km) : undefined,
              liters: liters ? parseFloat(liters) : undefined,
              pricePerLiter: pricePerLiter ? parseFloat(pricePerLiter) : undefined,
              vehicleId: activeVehicle.id,
            }
          : undefined,
    });

    Keyboard.dismiss();
    showToast('Gasto guardado');
    navigation.goBack();
  }, [
    canSave, parsedDate, normalizedDate, selectedCategory, amount, selectedSubcategory, description,
    date, recurrence, notes, isVehicleCategory, activeVehicle, km, liters, pricePerLiter,
  ]);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={[styles.header, ...formWidth]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
            hitSlop={8}
          >
            <Ionicons name="close" size={26} color={COLORS.textSecondary} />
          </TouchableOpacity>
          <Text style={styles.title}>Nuevo Gasto</Text>
          <Button title="Guardar" size="sm" onPress={handleSave} style={!canSave ? { opacity: 0.55 } : undefined} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={formWidth}>
          {/* Importe */}
          <View style={styles.amountBox}>
            <TextInput
              style={[
                styles.amountInput,
                { fontSize: amount.length > 9 ? AMOUNT_SIZE_SMALL : amount.length > 6 ? AMOUNT_SIZE_MEDIUM : AMOUNT_SIZE },
              ]}
              value={amount}
              onChangeText={handleAmountChange}
              placeholder="0,00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              maxLength={12}
              autoFocus
            />
            <Text style={styles.currencySymbol}>{currencySymbol(currency)}</Text>
          </View>
          {showErrors && !amountValid && (
            <Text style={[styles.errorText, { textAlign: 'center', marginBottom: SPACING.sm }]}>
              Introduce un importe mayor que 0
            </Text>
          )}

          {/* Descripcion */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Descripcion</Text>
            <TextInput
              style={styles.input}
              value={description}
              onChangeText={setDescription}
              placeholder={selectedCategory?.name ?? 'Ej: Mercadona, Repsol...'}
              placeholderTextColor={COLORS.textMuted}
              maxLength={60}
            />
          </View>

          {/* Categoria */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Categoria</Text>
            <View style={styles.categoriesGrid}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    selectedCategory?.id === cat.id && {
                      backgroundColor: COLORS.textPrimary,
                      borderColor: COLORS.textPrimary,
                    },
                  ]}
                  onPress={() => {
                    setSelectedCategory(cat);
                    setSelectedSubcategory(null);
                    const existing = useExpenseStore.getState().getExpensesByMonth(currentMonth)
                      .filter((e) => e.categoryId === cat.id);
                    setDuplicateWarning(existing.length > 0);
                  }}
                >
                  <Ionicons
                    name={cat.icon as any}
                    size={16}
                    color={selectedCategory?.id === cat.id ? COLORS.bg : COLORS.textSecondary}
                  />
                  <Text
                    style={[
                      styles.categoryChipText,
                      selectedCategory?.id === cat.id && { color: COLORS.bg },
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {showErrors && !categoryValid && (
              <Text style={[styles.errorText, { marginTop: SPACING.xs }]}>Elige una categoría</Text>
            )}
          </View>

          {/* Aviso duplicado */}
          {duplicateWarning && selectedCategory && (
            <View style={styles.duplicateWarning}>
              <Ionicons name="warning-outline" size={16} color={COLORS.warning} />
              <Text style={styles.duplicateWarningText}>
                Ya tienes gastos en <Text style={{ ...font('bold') }}>{selectedCategory.name}</Text> este mes. ¿Deseas añadir uno adicional?
              </Text>
            </View>
          )}

          {/* Subcategoria */}
          {selectedCategory?.subcategories && (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Subcategoria</Text>
              <View style={styles.subCatsGrid}>
                {selectedCategory.subcategories.map((sub) => (
                  <TouchableOpacity
                    key={sub.id}
                    style={[
                      styles.subCatChip,
                      selectedSubcategory === sub.id && {
                        backgroundColor: COLORS.textPrimary,
                        borderColor: COLORS.textPrimary,
                      },
                    ]}
                    onPress={() => setSelectedSubcategory(sub.id)}
                  >
                    <Text
                      style={[
                        styles.subCatText,
                        selectedSubcategory === sub.id && { color: COLORS.bg },
                      ]}
                    >
                      {sub.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Campos especiales para vehiculo */}
          {isVehicleCategory && selectedCategory.id === 'gasolina' && (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Datos de repostaje</Text>
              <View style={styles.row}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.sublabel}>Litros</Text>
                  <TextInput
                    style={styles.input}
                    value={liters}
                    onChangeText={setLiters}
                    placeholder="45"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.sublabel}>{currencySymbol(currency)}/Litro</Text>
                  <TextInput
                    style={styles.input}
                    value={pricePerLiter}
                    onChangeText={setPricePerLiter}
                    placeholder="1.65"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sublabel}>Km actual</Text>
                  <TextInput
                    style={styles.input}
                    value={km}
                    onChangeText={setKm}
                    placeholder="52000"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="number-pad"
                  />
                </View>
              </View>
            </View>
          )}

          {/* Fecha */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Fecha</Text>
            <TextInput
              style={[styles.input, showErrors && !dateValid ? { borderColor: COLORS.danger } : null]}
              value={date}
              onChangeText={setDate}
              onBlur={() => setDate(normalizeDate(date))}
              placeholder="dd/mm/aaaa"
              placeholderTextColor={COLORS.textMuted}
            />
            {showErrors && !dateValid && (
              <Text style={[styles.errorText, { marginTop: SPACING.xs }]}>Fecha no válida (usa dd/mm/aaaa)</Text>
            )}
            <View style={[styles.recurrenceRow, { marginTop: SPACING.xs }]}>
              {[
                { label: 'Hoy', value: todayStr },
                { label: 'Ayer', value: yesterdayStr },
              ].map((chip) => {
                const active = normalizedDate === chip.value;
                return (
                  <TouchableOpacity
                    key={chip.label}
                    style={[styles.recurrenceChip, active && styles.dateChipActive]}
                    onPress={() => setDate(chip.value)}
                    accessibilityRole="button"
                    accessibilityLabel={chip.label}
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.recurrenceText, active && { color: COLORS.bg, ...font('semibold') }]}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Recurrencia */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Repeticion</Text>
            <View style={styles.recurrenceRow}>
              {RECURRENCE_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.recurrenceChip,
                    recurrence === opt.value && styles.recurrenceChipActive,
                  ]}
                  onPress={() => setRecurrence(opt.value)}
                >
                  <Text
                    style={[
                      styles.recurrenceText,
                      recurrence === opt.value && styles.recurrenceTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Notas */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Notas (opcional)</Text>
            <TextInput
              style={[styles.input, styles.notesInput]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Añade una nota..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={3}
            />
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
    },
    title: { color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold') },
    amountBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: SPACING.xl,
    },
    currencySymbol: { color: C.textSecondary, fontSize: CURRENCY_SIZE, ...font('regular'), marginLeft: 8 },
    amountInput: {
      color: C.textPrimary,
      fontSize: AMOUNT_SIZE,
      ...font('bold'),
      fontVariant: ['tabular-nums'],
      letterSpacing: -1,
      minWidth: 120,
      textAlign: 'center',
    },
    fieldGroup: { paddingHorizontal: SPACING.md, marginBottom: SPACING.md },
    label: {
      ...LABEL_TEXT,
      color: C.textSecondary,
      marginBottom: SPACING.xs,
    },
    sublabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, marginBottom: 4, ...font('regular') },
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
    notesInput: { minHeight: 80, textAlignVertical: 'top' },
    categoriesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
    categoryChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'transparent',
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm + 4,
      paddingVertical: SPACING.xs + 2,
      borderWidth: 1,
      borderColor: C.border,
    },
    categoryChipText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    subCatsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
    subCatChip: {
      backgroundColor: 'transparent',
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm + 4,
      paddingVertical: SPACING.xs + 2,
      borderWidth: 1,
      borderColor: C.border,
    },
    subCatText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    recurrenceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
    recurrenceChip: {
      backgroundColor: 'transparent',
      borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm + 4,
      paddingVertical: SPACING.xs + 2,
      borderWidth: 1,
      borderColor: C.border,
    },
    recurrenceChipActive: { backgroundColor: C.textPrimary, borderColor: C.textPrimary },
    dateChipActive: { backgroundColor: C.textPrimary, borderColor: C.textPrimary },
    errorText: { color: C.danger, fontSize: FONTS.sizes.xs, ...font('regular') },
    recurrenceText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    recurrenceTextActive: { color: C.bg, ...font('semibold') },
    row: { flexDirection: 'row' },
    duplicateWarning: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.xs,
      backgroundColor: C.warning + '18',
      borderWidth: 1,
      borderColor: C.warning + '55',
      borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm,
      marginHorizontal: SPACING.md,
      marginBottom: SPACING.sm,
    },
    duplicateWarningText: {
      flex: 1,
      color: C.textSecondary,
      fontSize: FONTS.sizes.xs,
      ...font('regular'),
      lineHeight: 18,
    },
  });
}

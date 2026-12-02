import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, KeyboardAvoidingView, Keyboard, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { format, parse, isValid } from 'date-fns';

import { SPACING, FONTS, BORDER_RADIUS, LABEL_TEXT, ColorScheme, font } from '../constants/theme';
import Button from '../components/Button';
import { showToast } from '../components/AppToast';
import { useColors } from '../hooks/useColors';
import { useCurrency } from '../hooks/useCurrency';
import { currencySymbol } from '../constants/currencies';
import { useBreakpoint, useContentWidthStyle } from '../hooks/useBreakpoint';
import { CATEGORIES, INCOME_CATEGORIES } from '../constants/categories';
import { useAccountStore } from '../store/accountStore';
import { AccountEntryType, PaymentMethod, RecurrenceType } from '../types';

// Tamaños de los importes grandes (fuera de la escala de FONTS)
const AMOUNT_SIZE = 52;
const AMOUNT_SIZE_MEDIUM = 42;
const AMOUNT_SIZE_SMALL = 32;
const AMOUNT_SIGN_SIZE = 40;
const CURRENCY_SIZE = 32;

// Devuelve la fecha normalizada dd/MM/yyyy o null si no es valida
function normalizeDate(input: string): string | null {
  const m = input.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const norm = `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`;
  const parsed = parse(norm, 'dd/MM/yyyy', new Date());
  if (!isValid(parsed) || format(parsed, 'dd/MM/yyyy') !== norm) return null;
  const year = parsed.getFullYear();
  if (year < 2000 || year > 2100) return null;
  return norm;
}

const RECURRENCE_OPTIONS: { value: RecurrenceType; label: string }[] = [
  { value: 'ninguna', label: 'Sin repeticion' },
  { value: 'mensual', label: 'Mensual' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'anual', label: 'Anual' },
];

const PAYMENT_METHODS: { value: PaymentMethod; label: string; icon: string }[] = [
  { value: 'tarjeta', label: 'Tarjeta', icon: 'card-outline' },
  { value: 'transferencia', label: 'Transferencia', icon: 'swap-horizontal-outline' },
  { value: 'efectivo', label: 'Efectivo', icon: 'cash-outline' },
  { value: 'bizum', label: 'Bizum', icon: 'phone-portrait-outline' },
  { value: 'otro', label: 'Otro', icon: 'ellipsis-horizontal-outline' },
];

export default function AddEntryScreen() {
  const COLORS = useColors();
  const currency = useCurrency();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const bp = useBreakpoint();
  const contentWidth = useContentWidthStyle();
  const formWidth = [contentWidth, bp !== 'phone' && { maxWidth: 640 }];
  const navigation = useNavigation();
  const route = useRoute<any>();

  const editId: string | undefined = route.params?.entryId;
  const initialType: AccountEntryType = route.params?.type ?? 'gasto';

  const { entries, addEntry, updateEntry } = useAccountStore();
  const editEntry = editId ? entries.find((e) => e.id === editId) : undefined;

  const [entryType, setEntryType] = useState<AccountEntryType>(editEntry?.type ?? initialType);
  const [amount, setAmount] = useState(editEntry ? String(editEntry.amount) : '');
  const [description, setDescription] = useState(editEntry?.description ?? '');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(editEntry?.categoryId ?? null);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string | null>(editEntry?.subcategoryId ?? null);
  const [date, setDate] = useState(
    editEntry ? format(new Date(editEntry.date), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy')
  );
  const [recurrence, setRecurrence] = useState<RecurrenceType>(editEntry?.recurrence ?? 'ninguna');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(editEntry?.paymentMethod ?? null);
  const [notes, setNotes] = useState(editEntry?.notes ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const categories = entryType === 'ingreso' ? INCOME_CATEGORIES : CATEGORIES;
  const selectedCategory = categories.find((c) => c.id === selectedCategoryId) ?? null;

  const parsedAmount = parseFloat(amount.replace(',', '.'));
  const amountValid = !isNaN(parsedAmount) && parsedAmount > 0;
  const categoryValid = selectedCategoryId !== null;
  const normalizedDate = normalizeDate(date);
  const dateValid = normalizedDate !== null;
  const canSave = amountValid && categoryValid && dateValid;

  const accentColor = entryType === 'ingreso' ? COLORS.success : COLORS.danger;

  const handleAmountChange = useCallback((v: string) => {
    const onlyValid = v.replace(/[^0-9.,]/g, '');
    const parts = onlyValid.split(/[.,]/);
    if (parts.length > 2) return;
    if (parts[1] !== undefined && parts[1].length > 2) return;
    setAmount(onlyValid);
  }, []);

  const handleTypeChange = (t: AccountEntryType) => {
    setEntryType(t);
    setSelectedCategoryId(null);
    setSelectedSubcategoryId(null);
  };

  const handleSave = useCallback(() => {
    if (!canSave || !selectedCategoryId || !normalizedDate) {
      setShowErrors(true);
      showToast('Revisa los campos marcados', 'error');
      return;
    }

    setDate(normalizedDate);
    const isoDate = format(parse(normalizedDate, 'dd/MM/yyyy', new Date()), 'yyyy-MM-dd');

    const payload = {
      type: entryType,
      amount: parsedAmount,
      categoryId: selectedCategoryId,
      subcategoryId: selectedSubcategoryId ?? undefined,
      description: description.trim() || (selectedCategory?.name ?? entryType),
      date: isoDate,
      recurrence,
      isRecurring: recurrence !== 'ninguna',
      paymentMethod: paymentMethod ?? undefined,
      notes: notes.trim() || undefined,
    };

    if (editEntry) {
      updateEntry(editEntry.id, payload);
    } else {
      addEntry(payload);
    }

    Keyboard.dismiss();
    showToast(editEntry ? 'Movimiento actualizado' : 'Movimiento guardado');
    navigation.goBack();
  }, [canSave, normalizedDate, entryType, parsedAmount, selectedCategoryId, selectedSubcategoryId,
    description, date, recurrence, paymentMethod, notes, editEntry]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={[styles.header, ...formWidth, { borderBottomColor: accentColor + '44' }]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
            hitSlop={8}
          >
            <Ionicons name="close" size={26} color={COLORS.textSecondary} />
          </TouchableOpacity>
          <Text style={styles.title}>{editEntry ? 'Editar movimiento' : 'Nuevo movimiento'}</Text>
          <Button
            title="Guardar"
            size="sm"
            variant={entryType === 'ingreso' ? 'success' : 'danger'}
            onPress={handleSave}
            style={!canSave ? { opacity: 0.55 } : undefined}
          />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={formWidth}>
          {/* Toggle Ingreso / Gasto */}
          {!editEntry && (
            <View style={styles.typeToggle}>
              <TouchableOpacity
                style={[styles.typeBtn, entryType === 'ingreso' && { backgroundColor: COLORS.success, borderColor: COLORS.success }]}
                onPress={() => handleTypeChange('ingreso')}
              >
                <Ionicons name="arrow-up-circle-outline" size={18}
                  color={entryType === 'ingreso' ? COLORS.onPrimary : COLORS.textMuted} />
                <Text style={[styles.typeBtnText, entryType === 'ingreso' && { color: COLORS.onPrimary, ...font('bold') }]}>
                  Ingreso
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.typeBtn, entryType === 'gasto' && { backgroundColor: COLORS.danger, borderColor: COLORS.danger }]}
                onPress={() => handleTypeChange('gasto')}
              >
                <Ionicons name="arrow-down-circle-outline" size={18}
                  color={entryType === 'gasto' ? COLORS.onPrimary : COLORS.textMuted} />
                <Text style={[styles.typeBtnText, entryType === 'gasto' && { color: COLORS.onPrimary, ...font('bold') }]}>
                  Gasto
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Importe */}
          <View style={styles.amountBox}>
            <Text style={[styles.amountSign, { color: accentColor }]}>
              {entryType === 'ingreso' ? '+' : '-'}
            </Text>
            <TextInput
              style={[
                styles.amountInput,
                { color: accentColor, fontSize: amount.length > 9 ? AMOUNT_SIZE_SMALL : amount.length > 6 ? AMOUNT_SIZE_MEDIUM : AMOUNT_SIZE },
              ]}
              value={amount}
              onChangeText={handleAmountChange}
              placeholder="0,00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              maxLength={12}
              autoFocus={!editEntry}
            />
            <Text style={styles.currencySymbol}>{currencySymbol(currency)}</Text>
          </View>
          {showErrors && !amountValid && (
            <Text style={[styles.errorText, styles.amountError]}>Introduce un importe mayor que 0</Text>
          )}

          {/* Descripcion */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Descripcion</Text>
            <TextInput
              style={styles.input}
              value={description}
              onChangeText={setDescription}
              placeholder={selectedCategory?.name ?? (entryType === 'ingreso' ? 'Ej: Nomina marzo' : 'Ej: Mercadona')}
              placeholderTextColor={COLORS.textMuted}
              maxLength={60}
            />
          </View>

          {/* Categorias */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Categoria</Text>
            <View style={styles.categoriesGrid}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    selectedCategoryId === cat.id && { backgroundColor: cat.color, borderColor: cat.color },
                  ]}
                  onPress={() => { setSelectedCategoryId(cat.id); setSelectedSubcategoryId(null); }}
                >
                  <Ionicons
                    name={cat.icon as any}
                    size={15}
                    color={selectedCategoryId === cat.id ? COLORS.onPrimary : COLORS.textSecondary}
                  />
                  <Text style={[
                    styles.categoryChipText,
                    selectedCategoryId === cat.id && { color: COLORS.onPrimary },
                  ]}>
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {showErrors && !categoryValid && (
              <Text style={styles.errorText}>Elige una categoría</Text>
            )}
          </View>

          {/* Subcategoria */}
          {selectedCategory?.subcategories && (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Subcategoria</Text>
              <View style={styles.categoriesGrid}>
                {selectedCategory.subcategories.map((sub) => (
                  <TouchableOpacity
                    key={sub.id}
                    style={[
                      styles.subCatChip,
                      selectedSubcategoryId === sub.id && {
                        backgroundColor: selectedCategory.color + '33',
                        borderColor: selectedCategory.color,
                      },
                    ]}
                    onPress={() => setSelectedSubcategoryId(sub.id)}
                  >
                    <Text style={[
                      styles.subCatText,
                      selectedSubcategoryId === sub.id && { color: selectedCategory.color },
                    ]}>
                      {sub.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Fecha */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Fecha</Text>
            <TextInput
              style={[styles.input, showErrors && !dateValid && { borderColor: COLORS.danger }]}
              value={date}
              onChangeText={setDate}
              onBlur={() => { if (normalizedDate) setDate(normalizedDate); }}
              placeholder="dd/mm/aaaa"
              placeholderTextColor={COLORS.textMuted}
            />
            {showErrors && !dateValid && (
              <Text style={styles.errorText}>Fecha no válida (usa dd/mm/aaaa)</Text>
            )}
            <View style={styles.dateChips}>
              {[
                { label: 'Hoy', value: format(new Date(), 'dd/MM/yyyy') },
                { label: 'Ayer', value: format(new Date(Date.now() - 86400000), 'dd/MM/yyyy') },
              ].map((chip) => {
                const selected = normalizedDate === chip.value;
                return (
                  <TouchableOpacity
                    key={chip.label}
                    style={[styles.recurrenceChip, selected && { backgroundColor: accentColor, borderColor: accentColor }]}
                    onPress={() => setDate(chip.value)}
                    accessibilityRole="button"
                    accessibilityLabel={`Fecha: ${chip.label}`}
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.recurrenceText, selected && { color: COLORS.onPrimary, ...font('semibold') }]}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Metodo de pago */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Metodo de pago</Text>
            <View style={styles.paymentRow}>
              {PAYMENT_METHODS.map((pm) => (
                <TouchableOpacity
                  key={pm.value}
                  style={[
                    styles.paymentChip,
                    paymentMethod === pm.value && { backgroundColor: accentColor + '22', borderColor: accentColor },
                  ]}
                  onPress={() => setPaymentMethod(paymentMethod === pm.value ? null : pm.value)}
                >
                  <Ionicons
                    name={pm.icon as any}
                    size={14}
                    color={paymentMethod === pm.value ? accentColor : COLORS.textMuted}
                  />
                  <Text style={[
                    styles.paymentText,
                    paymentMethod === pm.value && { color: accentColor, ...font('semibold') },
                  ]}>
                    {pm.label}
                  </Text>
                </TouchableOpacity>
              ))}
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
                    recurrence === opt.value && { backgroundColor: accentColor + '22', borderColor: accentColor },
                  ]}
                  onPress={() => setRecurrence(opt.value)}
                >
                  <Text style={[
                    styles.recurrenceText,
                    recurrence === opt.value && { color: accentColor, ...font('semibold') },
                  ]}>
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
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
      borderBottomWidth: 1,
    },
    title: { color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold') },
    typeToggle: {
      flexDirection: 'row', gap: SPACING.sm,
      paddingHorizontal: SPACING.md, paddingVertical: SPACING.md,
    },
    typeBtn: {
      flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: SPACING.xs, paddingVertical: SPACING.sm + 2,
      borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: C.border,
      backgroundColor: 'transparent',
    },
    typeBtnText: { color: C.textMuted, fontSize: FONTS.sizes.md, ...font('regular') },
    amountBox: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      paddingVertical: SPACING.lg,
    },
    amountSign: { fontSize: AMOUNT_SIGN_SIZE, ...font('regular'), marginRight: 4 },
    amountInput: { ...font('bold'), fontVariant: ['tabular-nums'], letterSpacing: -1, minWidth: 100, textAlign: 'center' },
    currencySymbol: { color: C.textSecondary, fontSize: CURRENCY_SIZE, ...font('regular'), marginLeft: 6 },
    fieldGroup: { paddingHorizontal: SPACING.md, marginBottom: SPACING.md },
    label: {
      ...LABEL_TEXT, color: C.textSecondary,
      marginBottom: SPACING.xs,
    },
    input: {
      backgroundColor: C.bgCard, borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm + 4, color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('regular'),
      borderWidth: 1, borderColor: C.border,
    },
    errorText: { color: C.danger, fontSize: FONTS.sizes.xs, ...font('regular'), marginTop: SPACING.xs },
    amountError: { textAlign: 'center', marginTop: 0, marginBottom: SPACING.md },
    dateChips: { flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.sm },
    notesInput: { minHeight: 80, textAlignVertical: 'top' },
    categoriesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
    categoryChip: {
      flexDirection: 'row', alignItems: 'center', gap: 5,
      backgroundColor: 'transparent', borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm + 2, paddingVertical: SPACING.xs + 2,
      borderWidth: 1, borderColor: C.border,
    },
    categoryChipText: { color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular') },
    subCatChip: {
      backgroundColor: 'transparent', borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm + 4, paddingVertical: SPACING.xs + 2,
      borderWidth: 1, borderColor: C.border,
    },
    subCatText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    paymentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
    paymentChip: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: 'transparent', borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm + 2, paddingVertical: SPACING.xs + 2,
      borderWidth: 1, borderColor: C.border,
    },
    paymentText: { color: C.textMuted, fontSize: FONTS.sizes.sm, ...font('regular') },
    recurrenceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
    recurrenceChip: {
      backgroundColor: 'transparent', borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.sm + 4, paddingVertical: SPACING.xs + 2,
      borderWidth: 1, borderColor: C.border,
    },
    recurrenceText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
  });
}

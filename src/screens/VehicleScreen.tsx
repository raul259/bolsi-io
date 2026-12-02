import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { format, parse, isValid, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, font } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useCurrency } from '../hooks/useCurrency';
import { useBreakpoint, useContentWidthStyle } from '../hooks/useBreakpoint';
import Button from '../components/Button';
import FloatingAddButton from '../components/FloatingAddButton';
import { useVehicleStore } from '../store/vehicleStore';
import { useExpenseStore } from '../store/expenseStore';
import { formatCurrency } from '../utils/formatters';
import { Vehicle } from '../types';

function toISO(ddmmyyyy: string): string | undefined {
  if (!ddmmyyyy.trim()) return undefined;
  const parsed = parse(ddmmyyyy, 'dd/MM/yyyy', new Date());
  return isValid(parsed) ? format(parsed, 'yyyy-MM-dd') : undefined;
}

export default function VehicleScreen() {
  const COLORS = useColors();
  useCurrency();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const bp = useBreakpoint();
  const isDesktop = bp === 'desktop';
  const contentWidth = useContentWidthStyle();
  const modalBoxStyle = bp === 'phone' ? undefined : { maxWidth: 480, width: '100%' as const, alignSelf: 'center' as const };

  const {
    vehicles, activeVehicleId, addVehicle, updateVehicle, setActiveVehicle,
    getActiveVehicle, getUpcomingAlerts, updateKm,
  } = useVehicleStore();

  const { getExpensesByCategory } = useExpenseStore();
  const currentMonth = format(new Date(), 'yyyy-MM');

  const activeVehicle = getActiveVehicle();
  const alerts = activeVehicle ? getUpcomingAlerts(activeVehicle.id) : [];

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showKmModal, setShowKmModal] = useState(false);
  const [newKm, setNewKm] = useState('');

  const emptyForm = { name: '', brand: '', model: '', year: '', licensePlate: '', currentKm: '', fuelType: 'gasolina' as Vehicle['fuelType'], vehicleType: 'coche' as NonNullable<Vehicle['vehicleType']>, insuranceRenewal: '', itv: '' };
  const [form, setForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState(emptyForm);

  const gastosCocheEsteMes = activeVehicle
    ? ['gasolina', 'seguro_coche', 'mantenimiento_coche', 'parking'].reduce(
        (sum, catId) =>
          sum + getExpensesByCategory(catId, currentMonth).reduce((s, e) => s + e.amount, 0),
        0
      )
    : 0;

  const isoToDDMMYYYY = (iso?: string) =>
    iso ? format(parseISO(iso), 'dd/MM/yyyy') : '';

  const openEditModal = () => {
    if (!activeVehicle) return;
    setEditForm({
      name: activeVehicle.name,
      brand: activeVehicle.brand,
      model: activeVehicle.model,
      year: String(activeVehicle.year),
      licensePlate: activeVehicle.licensePlate,
      currentKm: String(activeVehicle.currentKm),
      fuelType: activeVehicle.fuelType,
      vehicleType: activeVehicle.vehicleType ?? 'coche',
      insuranceRenewal: isoToDDMMYYYY(activeVehicle.insuranceRenewal),
      itv: isoToDDMMYYYY(activeVehicle.itv),
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = () => {
    if (!activeVehicle) return;
    updateVehicle(activeVehicle.id, {
      name: editForm.name || `${editForm.brand} ${editForm.model}`,
      brand: editForm.brand,
      model: editForm.model,
      year: parseInt(editForm.year) || activeVehicle.year,
      licensePlate: editForm.licensePlate.toUpperCase(),
      currentKm: parseInt(editForm.currentKm) || activeVehicle.currentKm,
      fuelType: editForm.fuelType,
      vehicleType: editForm.vehicleType,
      insuranceRenewal: toISO(editForm.insuranceRenewal),
      itv: toISO(editForm.itv),
    });
    setShowEditModal(false);
  };

  const handleSaveVehicle = () => {
    addVehicle({
      name: form.name || `${form.brand} ${form.model}`,
      brand: form.brand,
      model: form.model,
      year: parseInt(form.year) || new Date().getFullYear(),
      licensePlate: form.licensePlate.toUpperCase(),
      currentKm: parseInt(form.currentKm) || 0,
      fuelType: form.fuelType,
      vehicleType: form.vehicleType,
      insuranceRenewal: toISO(form.insuranceRenewal),
      itv: toISO(form.itv),
    });
    setShowAddModal(false);
    setForm(emptyForm);
  };

  const handleUpdateKm = () => {
    if (!activeVehicle || !newKm) return;
    updateKm(activeVehicle.id, parseInt(newKm));
    setNewKm('');
    setShowKmModal(false);
  };

  if (vehicles.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={[styles.header, contentWidth]}>
          <Text style={styles.title}>Mi Vehiculo</Text>
        </View>
        <View style={styles.emptyContainer}>
          <Ionicons name="car-outline" size={80} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>Sin vehiculo registrado</Text>
          <Text style={styles.emptySubtext}>
            Añade tu coche para hacer seguimiento de gasolina, seguro, ITV y mantenimientos
          </Text>
          <Button
            title="Añadir Vehiculo"
            icon="add"
            onPress={() => setShowAddModal(true)}
            style={{ marginTop: SPACING.sm }}
          />
        </View>
        <AddVehicleModal
          visible={showAddModal} form={form} setForm={setForm}
          onClose={() => setShowAddModal(false)} onSave={handleSaveVehicle}
          styles={styles} colors={COLORS}
        />
      </SafeAreaView>
    );
  }

  const cardEl = activeVehicle ? (
    <View style={[styles.vehicleCard, isDesktop && styles.vehicleCardDesktop]}>
      <View style={styles.vehicleCardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.vehicleName}>{activeVehicle.name}</Text>
          <Text style={styles.vehicleSubtitle}>
            {activeVehicle.brand} {activeVehicle.model} · {activeVehicle.year}
          </Text>
          <Text style={styles.vehiclePlate}>{activeVehicle.licensePlate}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 8 }}>
          <TouchableOpacity
            onPress={openEditModal}
            accessibilityRole="button"
            accessibilityLabel="Editar vehiculo"
            hitSlop={8}
          >
            <Ionicons name="pencil-outline" size={20} color={COLORS.textMuted} />
          </TouchableOpacity>
          {activeVehicle.vehicleType === 'moto'
            ? <MaterialCommunityIcons name="motorbike" size={40} color={COLORS.primary} />
            : activeVehicle.vehicleType === 'furgoneta'
            ? <Ionicons name="car-sport" size={40} color={COLORS.primary} />
            : <Ionicons name="car" size={40} color={COLORS.primary} />
          }
        </View>
      </View>

      <View style={styles.vehicleStatsRow}>
        <View style={styles.vehicleStat}>
          <Text style={styles.vehicleStatValue}>
            {activeVehicle.currentKm.toLocaleString('es-ES')} km
          </Text>
          <Text style={styles.vehicleStatLabel}>Kilometraje</Text>
        </View>
        <View style={styles.vehicleStat}>
          <Text style={styles.vehicleStatValue}>{activeVehicle.fuelType}</Text>
          <Text style={styles.vehicleStatLabel}>Combustible</Text>
        </View>
        <View style={styles.vehicleStat}>
          <Text style={styles.vehicleStatValue}>{formatCurrency(gastosCocheEsteMes)}</Text>
          <Text style={styles.vehicleStatLabel}>Gasto este mes</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.updateKmBtn} onPress={() => setShowKmModal(true)}>
        <Ionicons name="speedometer-outline" size={16} color={COLORS.primary} />
        <Text style={styles.updateKmBtnText}>Actualizar kilometros</Text>
      </TouchableOpacity>
    </View>
  ) : null;

  const alertsEl = activeVehicle && alerts.length > 0 ? (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Alertas</Text>
        {alerts.map((alert, i) => (
          <View
            key={i}
            style={[styles.alertItem, alert.isUrgent && styles.alertItemUrgent]}
          >
            <Ionicons
              name={alert.isUrgent ? 'warning' : 'information-circle'}
              size={20}
              color={alert.isUrgent ? COLORS.danger : COLORS.warning}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.alertTitle}>{alert.label}</Text>
              {alert.daysRemaining !== undefined && (
                <Text style={styles.alertSubtext}>
                  {alert.daysRemaining > 0 ? `Quedan ${alert.daysRemaining} dias` : 'Vencido'}
                </Text>
              )}
              {alert.kmRemaining !== undefined && (
                <Text style={styles.alertSubtext}>
                  Quedan {alert.kmRemaining.toLocaleString('es-ES')} km
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>
  ) : null;

  const datesEl = activeVehicle ? (
    <View style={[styles.section, isDesktop && styles.sectionDesktop]}>
      <Text style={styles.sectionTitle}>Fechas importantes</Text>
      <View style={styles.datesCard}>
        <DateRow icon="shield-checkmark-outline" label="Seguro" date={activeVehicle.insuranceRenewal} styles={styles} colors={COLORS} />
        <DateRow icon="checkmark-circle-outline" label="ITV" date={activeVehicle.itv} styles={styles} colors={COLORS} />
        <DateRow icon="construct-outline" label="Ultimo servicio" date={activeVehicle.lastService} styles={styles} colors={COLORS} />
      </View>
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.header, contentWidth]}>
        <Text style={styles.title}>Mi Vehiculo</Text>
        <TouchableOpacity
          onPress={() => setShowAddModal(true)}
          accessibilityRole="button"
          accessibilityLabel="Añadir vehiculo"
          hitSlop={8}
        >
          <Ionicons name="add-circle-outline" size={26} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {vehicles.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.vehicleTabs}
          contentContainerStyle={[{ paddingHorizontal: SPACING.md, gap: SPACING.xs, alignItems: 'center' }, contentWidth]}
        >
          {vehicles.map((v) => (
            <TouchableOpacity
              key={v.id}
              style={[styles.vehicleTab, v.id === activeVehicleId && styles.vehicleTabActive]}
              onPress={() => setActiveVehicle(v.id)}
            >
              <Text style={[styles.vehicleTabText, v.id === activeVehicleId && styles.vehicleTabTextActive]}>
                {v.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={contentWidth}>
        {activeVehicle && (
          <>
            {isDesktop ? (
              <>
                <View style={styles.desktopRow}>
                  {cardEl}
                  {datesEl}
                </View>
                {alertsEl}
              </>
            ) : (
              <>
                {cardEl}
                {alertsEl}
                {datesEl}
              </>
            )}
          </>
        )}
        <View style={{ height: 88 }} />
      </ScrollView>

      {/* Modal actualizar km */}
      <Modal visible={showKmModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, modalBoxStyle]}>
            <Text style={styles.modalTitle}>Actualizar kilometros</Text>
            <TextInput
              style={styles.modalInput}
              value={newKm}
              onChangeText={setNewKm}
              placeholder={`Actual: ${activeVehicle?.currentKm.toLocaleString('es-ES')}`}
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
              autoFocus
            />
            <View style={styles.modalActions}>
              <Button
                title="Cancelar"
                variant="secondary"
                onPress={() => setShowKmModal(false)}
                style={{ flex: 1 }}
              />
              <Button title="Guardar" onPress={handleUpdateKm} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <AddVehicleModal
        visible={showAddModal} form={form} setForm={setForm}
        onClose={() => setShowAddModal(false)} onSave={handleSaveVehicle}
        styles={styles} colors={COLORS}
      />
      <AddVehicleModal
        visible={showEditModal} form={editForm} setForm={setEditForm}
        onClose={() => setShowEditModal(false)} onSave={handleSaveEdit}
        styles={styles} colors={COLORS} title="Editar Vehiculo"
      />
      <FloatingAddButton />
    </SafeAreaView>
  );
}

function DateRow({ icon, label, date, styles, colors }: {
  icon: string; label: string; date?: string;
  styles: ReturnType<typeof makeStyles>; colors: ColorScheme;
}) {
  return (
    <View style={styles.dateRow}>
      <Ionicons name={icon as any} size={18} color={colors.textSecondary} />
      <Text style={styles.dateLabel}>{label}</Text>
      <Text style={styles.dateValue}>
        {date ? format(parseISO(date), 'd MMM yyyy', { locale: es }) : 'No configurado'}
      </Text>
    </View>
  );
}

function AddVehicleModal({ visible, form, setForm, onClose, onSave, styles, colors, title = 'Nuevo Vehiculo' }: any) {
  const fuelTypes: Vehicle['fuelType'][] = ['gasolina', 'diesel', 'electrico', 'hibrido'];
  const bp = useBreakpoint();
  const boxStyle = bp === 'phone' ? undefined : { maxWidth: 480, width: '100%' as const, alignSelf: 'center' as const };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={[styles.modalSheet, { flex: 1 }]} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={[{ flex: 1 }, boxStyle]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
        <View style={styles.modalSheetHeader}>
          <TouchableOpacity
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
            hitSlop={8}
          >
            <Ionicons name="close" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>{title}</Text>
          <TouchableOpacity onPress={onSave}>
            <Text style={{ color: colors.primary, ...font('bold'), fontSize: FONTS.sizes.md }}>
              Guardar
            </Text>
          </TouchableOpacity>
        </View>
        <ScrollView
          contentContainerStyle={{ padding: SPACING.md }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {[
            ['Nombre (ej: Mi Coche)', 'name'],
            ['Marca', 'brand'],
            ['Modelo', 'model'],
            ['Año', 'year'],
            ['Matricula', 'licensePlate'],
            ['Kilometros actuales', 'currentKm'],
            ['Renovacion seguro (DD/MM/AAAA)', 'insuranceRenewal'],
            ['ITV (DD/MM/AAAA)', 'itv'],
          ].map(([placeholder, key]) => (
            <View key={key} style={{ marginBottom: SPACING.sm }}>
              <Text style={styles.dateLabel}>{placeholder}</Text>
              <TextInput
                style={styles.modalInput}
                value={form[key]}
                onChangeText={(v: string) => setForm((f: any) => ({ ...f, [key]: v }))}
                placeholder={placeholder}
                placeholderTextColor={colors.textMuted}
                keyboardType={['year', 'currentKm'].includes(key) ? 'number-pad' : 'default'}
              />
            </View>
          ))}
          <Text style={[styles.dateLabel, { marginBottom: SPACING.xs }]}>Tipo de vehiculo</Text>
          <View style={{ flexDirection: 'row', gap: SPACING.xs, marginBottom: SPACING.md }}>
            {(['coche', 'moto', 'furgoneta'] as const).map((vt) => (
              <TouchableOpacity
                key={vt}
                style={[styles.vehicleTab, form.vehicleType === vt && styles.vehicleTabActive]}
                onPress={() => setForm((f: any) => ({ ...f, vehicleType: vt }))}
              >
                <Text style={[styles.vehicleTabText, form.vehicleType === vt && styles.vehicleTabTextActive]}>
                  {vt}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.dateLabel}>Tipo de combustible</Text>
          <View style={{ flexDirection: 'row', gap: SPACING.xs, flexWrap: 'wrap' }}>
            {fuelTypes.map((ft) => (
              <TouchableOpacity
                key={ft}
                style={[styles.vehicleTab, form.fuelType === ft && styles.vehicleTabActive]}
                onPress={() => setForm((f: any) => ({ ...f, fuelType: ft }))}
              >
                <Text style={[styles.vehicleTabText, form.fuelType === ft && styles.vehicleTabTextActive]}>
                  {ft}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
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
      paddingVertical: SPACING.sm,
    },
    title: { color: C.textPrimary, fontSize: FONTS.sizes.xxl, ...font('heavy') },
    emptyContainer: {
      flex: 1, alignItems: 'center', justifyContent: 'center',
      padding: SPACING.xl, gap: SPACING.md,
    },
    emptyTitle: { color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold') },
    emptySubtext: { color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center', ...font('regular') },
    desktopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md, paddingHorizontal: SPACING.md, paddingTop: SPACING.md },
    vehicleCardDesktop: { flex: 1, margin: 0 },
    sectionDesktop: { flex: 1, paddingHorizontal: 0, marginBottom: 0 },
    vehicleTabs: { flexGrow: 0, maxHeight: 52, marginBottom: SPACING.xs },
    vehicleTab: {
      backgroundColor: 'transparent', borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.md, height: 36, justifyContent: 'center',
      borderWidth: 1, borderColor: C.border,
    },
    vehicleTabActive: { backgroundColor: C.textPrimary, borderColor: C.textPrimary },
    vehicleTabText: { color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    vehicleTabTextActive: { color: C.bg, ...font('bold') },
    vehicleCard: {
      backgroundColor: C.bgCard, borderRadius: BORDER_RADIUS.md,
      borderWidth: 1, borderColor: C.border,
      margin: SPACING.md, padding: SPACING.md,
    },
    vehicleCardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: SPACING.md },
    vehicleName: { color: C.textPrimary, fontSize: FONTS.sizes.xl, ...font('heavy') },
    vehicleSubtitle: { color: C.textSecondary, fontSize: FONTS.sizes.sm, marginTop: 2, ...font('regular') },
    vehiclePlate: {
      color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('bold'),
      marginTop: 4, borderWidth: 1, borderColor: C.border,
      paddingHorizontal: 8, paddingVertical: 2, borderRadius: BORDER_RADIUS.sm,
      alignSelf: 'flex-start', letterSpacing: 2,
    },
    vehicleIcon: { justifyContent: 'center' },
    vehicleStatsRow: {
      flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.border,
      paddingVertical: SPACING.sm, marginBottom: SPACING.sm,
    },
    vehicleStat: { flex: 1, alignItems: 'center' },
    vehicleStatValue: { color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('bold'), fontVariant: ['tabular-nums'] },
    vehicleStatLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, ...font('regular') },
    updateKmBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: SPACING.xs, borderWidth: 1, borderColor: C.primary,
      borderRadius: BORDER_RADIUS.md, padding: SPACING.xs + 4,
    },
    updateKmBtnText: { color: C.primary, fontSize: FONTS.sizes.sm, ...font('semibold') },
    section: { paddingHorizontal: SPACING.md, marginBottom: SPACING.md },
    sectionTitle: { color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold'), marginBottom: SPACING.sm },
    alertItem: {
      flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm,
      backgroundColor: C.warning + '15', borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm, borderWidth: 1, borderColor: C.warning + '40',
      marginBottom: SPACING.xs,
    },
    alertItemUrgent: { backgroundColor: C.danger + '15', borderColor: C.danger + '40' },
    alertTitle: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('semibold') },
    alertSubtext: { color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular') },
    datesCard: { backgroundColor: C.bgCard, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: C.border, padding: SPACING.sm },
    dateRow: {
      flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
      paddingVertical: SPACING.xs + 2, borderBottomWidth: 1, borderBottomColor: C.border,
    },
    dateLabel: { flex: 1, color: C.textSecondary, fontSize: FONTS.sizes.sm, ...font('regular') },
    dateValue: { color: C.textPrimary, fontSize: FONTS.sizes.sm, ...font('semibold'), fontVariant: ['tabular-nums'] },
    modalOverlay: {
      flex: 1, backgroundColor: C.overlay,
      justifyContent: 'center', padding: SPACING.xl,
    },
    modalBox: { backgroundColor: C.bgCard, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: C.border, padding: SPACING.lg },
    modalTitle: {
      color: C.textPrimary, fontSize: FONTS.sizes.lg, ...font('bold'),
      textAlign: 'center', marginBottom: SPACING.md,
    },
    modalInput: {
      backgroundColor: C.bgInput, borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm + 4, color: C.textPrimary, fontSize: FONTS.sizes.md, ...font('regular'),
      borderWidth: 1, borderColor: C.border,
    },
    modalActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md },
    modalSheet: { flex: 1, backgroundColor: C.bg },
    modalSheetHeader: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      padding: SPACING.md, borderBottomWidth: 1, borderBottomColor: C.border,
    },
  });
}

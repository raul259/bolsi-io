import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, TextInput,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Clipboard, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useHouseholdStore } from '../store/householdStore';
import { useExpenseStore } from '../store/expenseStore';
import { useBudgetStore } from '../store/budgetStore';
import { useVehicleStore } from '../store/vehicleStore';
import { useAccountStore } from '../store/accountStore';
import { logger } from '../utils/logger';

const AVATAR_PALETTE = ['#6C63FF', '#F59E0B', '#22C55E', '#06B6D4', '#EF4444', '#8B5CF6', '#EC4899'];

function avatarColorFor(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export default function HouseholdScreen() {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const navigation = useNavigation();

  const { householdCode, deviceName, members, setDeviceName, createHousehold, joinHousehold, leaveHousehold } =
    useHouseholdStore();
  const { expenses } = useExpenseStore();
  const { budgets } = useBudgetStore();
  const { vehicles } = useVehicleStore();

  const [nameInput, setNameInput] = useState(deviceName);
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'menu' | 'join'>('menu');

  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);

  const handleSaveName = () => {
    setDeviceName(nameInput.trim() || 'Mi movil');
    Alert.alert('Guardado', 'Nombre del dispositivo actualizado.');
  };

  const handleCreate = async () => {
    Alert.alert(
      'Crear hogar compartido',
      `Se compartiran ${expenses.length} gastos, ${budgets.length} presupuestos, ${vehicles.length} vehiculos y ${useAccountStore.getState().entries.length} entradas del libro de cuentas. ¿Continuar?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Crear',
          onPress: async () => {
            setLoading(true);
            try {
              // Leer datos frescos del store en el momento de confirmar, no del closure del render
              const code = await createHousehold({
                expenses: useExpenseStore.getState().expenses,
                budgets: useBudgetStore.getState().budgets,
                vehicles: useVehicleStore.getState().vehicles,
                accountEntries: useAccountStore.getState().entries,
              });
              if (mountedRef.current) {
                Alert.alert(
                  '¡Hogar creado!',
                  `Tu codigo es:\n\n${code}\n\nCompartelo con tu pareja para que se una.`
                );
              }
            } catch (e) {
              logger.error('[Hogar] createHousehold failed', e instanceof Error ? e : new Error(String(e)), 'HouseholdScreen');
              if (mountedRef.current) {
                Alert.alert('Error', 'No se pudo crear el hogar. Comprueba tu conexion.');
              }
            } finally {
              if (mountedRef.current) setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleJoin = async () => {
    if (joinCode.trim().length < 6) {
      Alert.alert('Codigo invalido', 'El codigo debe tener 6 caracteres.');
      return;
    }
    setLoading(true);
    try {
      const result = await joinHousehold(joinCode);
      if (!mountedRef.current) return;
      if (!result.success) {
        Alert.alert('Error', result.error ?? 'Codigo no encontrado.');
        return;
      }
      // useFirestoreSync trae los datos del hogar (y sube los locales) al activarse householdCode
      setMode('menu');
      Alert.alert('¡Unido al hogar!', 'Los datos compartidos se sincronizan cada pocos segundos.');
    } catch (e) {
      logger.error('[Hogar] joinHousehold failed', e instanceof Error ? e : new Error(String(e)), 'HouseholdScreen');
      if (mountedRef.current) {
        Alert.alert('Error', 'No se pudo unir al hogar. Comprueba tu conexion.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleLeave = () => {
    Alert.alert(
      'Salir del hogar',
      'Los datos compartidos se borrarán de este dispositivo. Esta acción no afecta al otro dispositivo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Salir',
          style: 'destructive',
          onPress: () => {
            leaveHousehold();
            useExpenseStore.setState({ expenses: [] });
            useBudgetStore.setState({ budgets: [] });
            useVehicleStore.setState({ vehicles: [], activeVehicleId: null });
            useAccountStore.setState({ entries: [] });
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.textSecondary} />
        </TouchableOpacity>
        <Text style={styles.title}>Hogar compartido</Text>
        <View style={{ width: 24 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: SPACING.md }}>

          {/* Nombre del dispositivo */}
          <Text style={styles.sectionTitle}>Tu dispositivo</Text>
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Como te ve tu pareja</Text>
            <View style={styles.nameRow}>
              <TextInput
                style={styles.nameInput}
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Ej: iPhone de Ana"
                placeholderTextColor={COLORS.textMuted}
                maxLength={20}
              />
              <TouchableOpacity style={styles.saveNameBtn} onPress={handleSaveName}>
                <Text style={styles.saveNameText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Estado del hogar */}
          {householdCode ? (
            <React.Fragment key="household-active">
              <Text style={styles.sectionTitle}>Hogar activo</Text>
              <View style={styles.activeCard}>
                <View style={styles.activeTopRow}>
                  <Text style={styles.activeLabel}>Codigo de tu hogar</Text>
                  <View style={styles.syncBadge}>
                    <View style={styles.syncDot} />
                    <Text style={styles.syncText}>Sincronizado</Text>
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.codeChip}
                  onPress={() => {
                    Clipboard.setString(householdCode!);
                    Alert.alert('Copiado', `Codigo "${householdCode}" copiado al portapapeles.`);
                  }}
                >
                  <Text style={styles.activeCode}>{householdCode}</Text>
                  <View style={styles.codeChipHint}>
                    <Ionicons name="copy-outline" size={14} color="#fff" />
                    <Text style={styles.codeChipHintText}>Toca para copiar</Text>
                  </View>
                </TouchableOpacity>

                {/* Miembros */}
                {members.length > 0 && (
                  <View style={styles.membersBox}>
                    <Text style={styles.membersTitle}>
                      {members.length} {members.length === 1 ? 'dispositivo' : 'dispositivos'}
                    </Text>
                    {members.map((m) => (
                      <View key={m.uid} style={styles.memberRow}>
                        <View style={[styles.avatar, { backgroundColor: avatarColorFor(m.uid) }]}>
                          <Text style={styles.avatarText}>{m.name.trim().charAt(0).toUpperCase() || '?'}</Text>
                        </View>
                        <Text style={styles.memberName}>{m.name}</Text>
                        {m.uid === useHouseholdStore.getState().uid && (
                          <Text style={styles.meTag}>Tú</Text>
                        )}
                      </View>
                    ))}
                  </View>
                )}

                <TouchableOpacity style={styles.leaveBtn} onPress={handleLeave}>
                  <Ionicons name="exit-outline" size={16} color={COLORS.danger} />
                  <Text style={styles.leaveText}>Salir del hogar</Text>
                </TouchableOpacity>
              </View>

              {/* Instruccion para la pareja */}
              <View style={styles.infoCard}>
                <Ionicons name="information-circle-outline" size={20} color={COLORS.info} />
                <Text style={styles.infoText}>
                  Tu pareja debe ir a{' '}
                  <Text style={{ fontWeight: '700' }}>Ajustes → Hogar compartido → Unirse</Text>
                  {' '}e introducir el codigo{' '}
                  <Text style={{ fontWeight: '700', color: COLORS.primary }}>{householdCode}</Text>
                </Text>
              </View>
              <TouchableOpacity
                style={styles.shareBtn}
                onPress={() => Share.share({
                  message: `Únete a mi hogar en Bolsi.io con el código: ${householdCode}\n\nDescarga la app e introduce el código en Ajustes → Hogar compartido → Unirse.`,
                })}
              >
                <Ionicons name="share-outline" size={18} color="#fff" />
                <Text style={styles.shareBtnText}>Compartir código</Text>
              </TouchableOpacity>
            </React.Fragment>
          ) : (
            <React.Fragment key="household-empty">
              <View style={styles.emptyHero}>
                <View style={[styles.emptyHeroIcon, { backgroundColor: COLORS.primary }]}>
                  <Ionicons name="home-outline" size={34} color="#fff" />
                </View>
                <Text style={styles.emptyHeroTitle}>Comparte tus gastos</Text>
                <Text style={styles.emptyHeroDesc}>
                  Crea un hogar para ver y añadir gastos junto a tu pareja, cada uno desde su móvil.
                </Text>
              </View>
              <Text style={styles.sectionTitle}>Sin hogar activo</Text>

              {mode === 'menu' ? (
                <View style={styles.optionsBox}>
                  {/* Crear hogar */}
                  <TouchableOpacity
                    style={styles.optionCard}
                    onPress={handleCreate}
                    disabled={loading}
                  >
                    <View style={[styles.optionIcon, { backgroundColor: COLORS.primary + '22' }]}>
                      <Ionicons name="add-circle-outline" size={28} color={COLORS.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionTitle}>Crear hogar</Text>
                      <Text style={styles.optionDesc}>
                        Genera un codigo y comparte tus datos. Tu pareja lo introduce para unirse.
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                  </TouchableOpacity>

                  <View style={styles.divider} />

                  {/* Unirse */}
                  <TouchableOpacity
                    style={styles.optionCard}
                    onPress={() => setMode('join')}
                    disabled={loading}
                  >
                    <View style={[styles.optionIcon, { backgroundColor: COLORS.success + '22' }]}>
                      <Ionicons name="enter-outline" size={28} color={COLORS.success} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionTitle}>Unirse a un hogar</Text>
                      <Text style={styles.optionDesc}>
                        Introduce el codigo de 6 letras que te dio tu pareja.
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.card}>
                  <TouchableOpacity
                    style={styles.backLink}
                    onPress={() => setMode('menu')}
                  >
                    <Ionicons name="arrow-back" size={14} color={COLORS.primary} />
                    <Text style={styles.backLinkText}>Volver</Text>
                  </TouchableOpacity>
                  <Text style={styles.fieldLabel}>Codigo del hogar</Text>
                  <TextInput
                    style={styles.codeInput}
                    value={joinCode}
                    onChangeText={(t) => setJoinCode(t.toUpperCase())}
                    placeholder="Ej: AB3X9Z"
                    placeholderTextColor={COLORS.textMuted}
                    maxLength={6}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    autoFocus
                  />
                  <TouchableOpacity
                    style={[styles.joinBtn, loading && { opacity: 0.5 }]}
                    onPress={handleJoin}
                    disabled={loading}
                  >
                    {loading
                      ? <ActivityIndicator color="#fff" />
                      : <Text style={styles.joinBtnText}>Unirse al hogar</Text>
                    }
                  </TouchableOpacity>
                </View>
              )}

              {loading && mode === 'menu' && (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color={COLORS.primary} />
                  <Text style={styles.loadingText}>Creando hogar...</Text>
                </View>
              )}
            </React.Fragment>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, gap: SPACING.sm,
    },
    title: { flex: 1, color: C.textPrimary, fontSize: FONTS.sizes.xl, fontWeight: '800', textAlign: 'center' },
    sectionTitle: {
      color: C.textMuted, fontSize: FONTS.sizes.xs, fontWeight: '700',
      textTransform: 'uppercase', letterSpacing: 1,
      marginBottom: SPACING.xs, marginTop: SPACING.md,
    },
    card: {
      backgroundColor: C.bgCard, borderRadius: BORDER_RADIUS.xl,
      padding: SPACING.md, marginBottom: SPACING.sm,
    },
    fieldLabel: {
      color: C.textSecondary, fontSize: FONTS.sizes.sm,
      fontWeight: '600', marginBottom: SPACING.xs,
    },
    nameRow: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center' },
    nameInput: {
      flex: 1, backgroundColor: C.bgCardLight, borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm + 2, color: C.textPrimary, fontSize: FONTS.sizes.md,
      borderWidth: 1, borderColor: C.border,
    },
    saveNameBtn: {
      backgroundColor: C.primary, borderRadius: BORDER_RADIUS.md,
      paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm + 2,
    },
    saveNameText: { color: '#fff', fontWeight: '700', fontSize: FONTS.sizes.sm },
    activeCard: {
      backgroundColor: C.bgCard, borderRadius: BORDER_RADIUS.xl,
      padding: SPACING.md, marginBottom: SPACING.sm,
      borderWidth: 1, borderColor: C.primary + '33',
    },
    activeTopRow: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      marginBottom: SPACING.sm,
    },
    activeLabel: { color: C.textMuted, fontSize: FONTS.sizes.xs, fontWeight: '600' },
    codeChip: {
      backgroundColor: C.primary, borderRadius: BORDER_RADIUS.lg, paddingVertical: SPACING.md,
      alignItems: 'center', marginBottom: SPACING.md,
    },
    activeCode: {
      color: '#fff', fontSize: FONTS.sizes.xxxl,
      fontWeight: '800', letterSpacing: 6,
    },
    codeChipHint: {
      flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: SPACING.xs, opacity: 0.85,
    },
    codeChipHintText: { color: '#fff', fontSize: FONTS.sizes.xs, fontWeight: '600' },
    syncBadge: {
      flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: C.success + '22', borderRadius: BORDER_RADIUS.full,
      paddingHorizontal: SPACING.sm, paddingVertical: 4,
    },
    syncDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.success },
    syncText: { color: C.success, fontSize: FONTS.sizes.xs, fontWeight: '700' },
    membersBox: {
      backgroundColor: C.bgCardLight, borderRadius: BORDER_RADIUS.md,
      padding: SPACING.sm, marginBottom: SPACING.sm, gap: SPACING.sm,
    },
    membersTitle: { color: C.textMuted, fontSize: FONTS.sizes.xs, marginBottom: 4 },
    memberRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
    avatar: {
      width: 28, height: 28, borderRadius: 14,
      alignItems: 'center', justifyContent: 'center',
    },
    avatarText: { color: '#fff', fontSize: FONTS.sizes.xs, fontWeight: '800' },
    memberName: { flex: 1, color: C.textSecondary, fontSize: FONTS.sizes.sm },
    meTag: {
      color: C.primary, fontSize: FONTS.sizes.xs, fontWeight: '700',
      backgroundColor: C.primary + '22', borderRadius: BORDER_RADIUS.full,
      paddingHorizontal: 6, paddingVertical: 1,
    },
    leaveBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: SPACING.xs, borderWidth: 1, borderColor: C.danger + '44',
      borderRadius: BORDER_RADIUS.md, padding: SPACING.sm,
    },
    leaveText: { color: C.danger, fontSize: FONTS.sizes.sm, fontWeight: '600' },
    emptyHero: { alignItems: 'center', paddingVertical: SPACING.lg, paddingHorizontal: SPACING.md },
    emptyHeroIcon: {
      width: 72, height: 72, borderRadius: 36,
      alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.md,
    },
    emptyHeroTitle: { color: C.textPrimary, fontSize: FONTS.sizes.xl, fontWeight: '800', marginBottom: SPACING.xs },
    emptyHeroDesc: {
      color: C.textMuted, fontSize: FONTS.sizes.sm, textAlign: 'center',
      lineHeight: 20, maxWidth: 280,
    },
    infoCard: {
      flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm,
      backgroundColor: C.info + '12', borderRadius: BORDER_RADIUS.lg,
      borderWidth: 1, borderColor: C.info + '33', padding: SPACING.sm + 4,
    },
    infoText: { flex: 1, color: C.textSecondary, fontSize: FONTS.sizes.sm, lineHeight: 20 },
    optionsBox: {
      backgroundColor: C.bgCard, borderRadius: BORDER_RADIUS.xl, overflow: 'hidden',
    },
    optionCard: {
      flexDirection: 'row', alignItems: 'center',
      padding: SPACING.md, gap: SPACING.sm,
    },
    optionIcon: {
      width: 52, height: 52, borderRadius: BORDER_RADIUS.lg,
      alignItems: 'center', justifyContent: 'center',
    },
    optionTitle: { color: C.textPrimary, fontSize: FONTS.sizes.md, fontWeight: '700', marginBottom: 2 },
    optionDesc: { color: C.textMuted, fontSize: FONTS.sizes.xs, lineHeight: 16 },
    divider: { height: 1, backgroundColor: C.border, marginHorizontal: SPACING.md },
    backLink: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: SPACING.md },
    backLinkText: { color: C.primary, fontSize: FONTS.sizes.sm },
    codeInput: {
      backgroundColor: C.bgCardLight, borderRadius: BORDER_RADIUS.md,
      padding: SPACING.md, color: C.primary, fontSize: 32, fontWeight: '800',
      borderWidth: 1, borderColor: C.border, textAlign: 'center',
      letterSpacing: 8, marginBottom: SPACING.md,
    },
    joinBtn: {
      backgroundColor: C.success, borderRadius: BORDER_RADIUS.full,
      padding: SPACING.sm + 4, alignItems: 'center',
    },
    joinBtnText: { color: '#fff', fontWeight: '700', fontSize: FONTS.sizes.md },
    loadingRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, justifyContent: 'center', marginTop: SPACING.md },
    loadingText: { color: C.textMuted, fontSize: FONTS.sizes.sm },
    shareBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
      gap: SPACING.xs, backgroundColor: C.primary, borderRadius: BORDER_RADIUS.full,
      padding: SPACING.sm + 4, marginTop: SPACING.sm,
    },
    shareBtnText: { color: '#fff', fontWeight: '700', fontSize: FONTS.sizes.md },
  });
}

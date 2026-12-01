import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { SPACING, FONTS, BORDER_RADIUS, ColorScheme, font } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { VehicleAlert } from '../store/vehicleStore';

interface Props {
  alerts: VehicleAlert[];
  vehicleName: string;
}

export default function VehicleAlertBanner({ alerts, vehicleName }: Props) {
  const COLORS = useColors();
  const styles = useMemo(() => makeStyles(COLORS), [COLORS]);
  const navigation = useNavigation<any>();
  const urgentCount = alerts.filter((a) => a.isUrgent).length;
  const color = urgentCount > 0 ? COLORS.danger : COLORS.warning;

  return (
    <TouchableOpacity
      style={[styles.container, { borderColor: color }]}
      onPress={() => navigation.navigate('Vehiculo')}
    >
      <Ionicons name={urgentCount > 0 ? 'warning' : 'car'} size={22} color={color} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color }]}>
          {urgentCount > 0 ? `${urgentCount} alerta urgente` : 'Aviso de vehiculo'} · {vehicleName}
        </Text>
        <Text style={styles.subtitle}>
          {alerts[0].label}
          {alerts.length > 1 && ` y ${alerts.length - 1} mas`}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={color} />
    </TouchableOpacity>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: BORDER_RADIUS.md,
      borderWidth: 1,
      backgroundColor: C.bgCard,
      padding: SPACING.sm + 4,
      gap: SPACING.sm,
      marginBottom: SPACING.md,
    },
    title: { fontSize: FONTS.sizes.sm, ...font('bold') },
    subtitle: { color: C.textSecondary, fontSize: FONTS.sizes.xs, ...font('regular'), marginTop: 2 },
  });
}

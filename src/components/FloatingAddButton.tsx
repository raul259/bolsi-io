import React, { useMemo } from 'react';
import { TouchableOpacity, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';

interface Props {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export default function FloatingAddButton({ onPress, style }: Props) {
  const C = useColors();
  const navigation = useNavigation<any>();
  const styles = useMemo(() => makeStyles(C), [C]);

  return (
    <TouchableOpacity
      style={[styles.fab, style]}
      onPress={onPress ?? (() => navigation.navigate('AddExpense', {}))}
      accessibilityLabel="Añadir gasto"
      accessibilityRole="button"
    >
      <Ionicons name="add" size={30} color={C.onPrimary} />
    </TouchableOpacity>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    fab: {
      position: 'absolute',
      bottom: 80,
      right: 24,
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: C.primary,
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: C.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.5,
      shadowRadius: 12,
      elevation: 8,
    },
  });
}

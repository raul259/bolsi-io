import React, { useMemo } from 'react';
import { TouchableOpacity, StyleSheet, useWindowDimensions, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useBreakpoint, CONTENT_MAX_WIDTH, SIDEBAR_WIDTH } from '../hooks/useBreakpoint';

interface Props {
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export default function FloatingAddButton({ onPress, style }: Props) {
  const C = useColors();
  const navigation = useNavigation<any>();
  const styles = useMemo(() => makeStyles(C), [C]);
  const bp = useBreakpoint();
  const { width } = useWindowDimensions();
  const maxWidth = CONTENT_MAX_WIDTH[bp];
  const areaWidth = bp === 'desktop' ? width - SIDEBAR_WIDTH : width;
  const right = maxWidth ? Math.max(24, (areaWidth - maxWidth) / 2 + 24) : 24;

  return (
    <TouchableOpacity
      style={[styles.fab, { right }, style]}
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
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 3,
    },
  });
}

import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useColors } from '../hooks/useColors';

export default function FloatingAddButton() {
  const COLORS = useColors();
  const navigation = useNavigation<any>();

  return (
    <TouchableOpacity
      style={[styles.fab, { backgroundColor: COLORS.primary, shadowColor: COLORS.primary }]}
      onPress={() => navigation.navigate('AddExpense', {})}
    >
      <Ionicons name="add" size={30} color="#fff" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 80,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
});

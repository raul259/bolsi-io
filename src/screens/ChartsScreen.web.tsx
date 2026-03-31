import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function ChartsScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F0F1A' }}>
      <Ionicons name="pie-chart-outline" size={48} color="#6B7280" />
      <Text style={{ color: '#6B7280', marginTop: 12, fontSize: 16 }}>
        Gráficas no disponibles en web
      </Text>
    </View>
  );
}

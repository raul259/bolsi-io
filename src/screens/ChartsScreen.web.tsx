import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { FONTS, SPACING, font } from '../constants/theme';
import { useColors } from '../hooks/useColors';

export default function ChartsScreen() {
  const C = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
      <Ionicons name="pie-chart-outline" size={48} color={C.textSecondary} />
      <Text style={{ color: C.textSecondary, marginTop: SPACING.sm + 4, fontSize: FONTS.sizes.md, ...font('regular') }}>
        Gráficas no disponibles en web
      </Text>
    </View>
  );
}

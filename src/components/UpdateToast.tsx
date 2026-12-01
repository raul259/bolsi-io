import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ColorScheme, FONTS, BORDER_RADIUS } from '../constants/theme';
import { useColors } from '../hooks/useColors';

interface Props {
  visible: boolean;
}

export default function UpdateToast({ visible }: Props) {
  const C = useColors();
  const styles = useMemo(() => makeStyles(C), [C]);
  const translateY = useRef(new Animated.Value(-100)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;

    // Slide in
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, tension: 80, friction: 10 }),
      Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();

    // Slide out after 3.5s
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(translateY, { toValue: -100, duration: 400, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start();
    }, 3500);

    return () => clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.container, { transform: [{ translateY }], opacity }]}>
      <View style={styles.toast}>
        <View style={styles.iconWrap}>
          <Ionicons name="checkmark-circle" size={20} color={C.success} />
        </View>
        <View>
          <Text style={styles.title}>App actualizada</Text>
          <Text style={styles.subtitle}>Ya tienes la última versión</Text>
        </View>
      </View>
    </Animated.View>
  );
}

function makeStyles(C: ColorScheme) {
  return StyleSheet.create({
    container: {
      position: 'absolute',
      top: 56,
      left: 16,
      right: 16,
      zIndex: 9999,
    },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: C.bgCard,
      borderRadius: BORDER_RADIUS.lg,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: C.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 8,
    },
    iconWrap: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: C.success + '33',
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      color: C.textPrimary,
      fontWeight: FONTS.weights.bold,
      fontSize: FONTS.sizes.sm,
    },
    subtitle: {
      color: C.textSecondary,
      fontSize: FONTS.sizes.xs,
      marginTop: 1,
    },
  });
}

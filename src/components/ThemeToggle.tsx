import React, { useEffect, useRef } from 'react';
import { Animated, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';

const TOGGLE_WIDTH = 56;
const TOGGLE_HEIGHT = 30;
const THUMB_SIZE = 24;
const THUMB_PADDING = 3;
const THUMB_TRAVEL = TOGGLE_WIDTH - THUMB_SIZE - THUMB_PADDING * 2;

export default function ThemeToggle() {
  const { isDark, toggleTheme } = useThemeStore();
  const translateX = useRef(new Animated.Value(isDark ? THUMB_TRAVEL : 0)).current;
  const bgAnim = useRef(new Animated.Value(isDark ? 1 : 0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateX, {
        toValue: isDark ? THUMB_TRAVEL : 0,
        useNativeDriver: false,
        bounciness: 4,
      }),
      Animated.timing(bgAnim, {
        toValue: isDark ? 1 : 0,
        duration: 200,
        useNativeDriver: false,
      }),
    ]).start();
  }, [isDark]);

  const pillBg = bgAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#E8E8F8', '#1A1A2E'],
  });

  const thumbBg = bgAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#3A3A5A', '#FFFFFF'],
  });

  const iconColor = isDark ? '#1A1A2E' : '#FFFFFF';

  return (
    <TouchableOpacity onPress={toggleTheme} activeOpacity={0.85}>
      <Animated.View style={[styles.pill, { backgroundColor: pillBg }]}>
        <Animated.View
          style={[
            styles.thumb,
            { backgroundColor: thumbBg, transform: [{ translateX }] },
          ]}
        >
          <Ionicons
            name={isDark ? 'moon' : 'sunny'}
            size={14}
            color={iconColor}
          />
        </Animated.View>
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: TOGGLE_WIDTH,
    height: TOGGLE_HEIGHT,
    borderRadius: TOGGLE_HEIGHT / 2,
    justifyContent: 'center',
    paddingHorizontal: THUMB_PADDING,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
});

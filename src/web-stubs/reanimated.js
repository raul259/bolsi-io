// Web stub for react-native-reanimated
// Provides minimal API so gesture-handler doesn't crash on web
const { Animated, View, Text, ScrollView, FlatList, Image } = require('react-native');

const useSharedValue = (val) => ({ value: val });
const useAnimatedStyle = (fn) => ({});
const useAnimatedGestureHandler = () => ({});
const useAnimatedScrollHandler = () => ({});
const useAnimatedRef = () => ({ current: null });
const useDerivedValue = (fn) => ({ value: fn() });
const useAnimatedReaction = () => {};
const useAnimatedProps = () => ({});
const withTiming = (val) => val;
const withSpring = (val) => val;
const withDecay = (val) => val;
const withDelay = (_, val) => val;
const withRepeat = (val) => val;
const withSequence = (...vals) => vals[vals.length - 1];
const runOnJS = (fn) => fn;
const runOnUI = (fn) => fn;
const cancelAnimation = () => {};
const interpolate = (val, input, output) => {
  const ratio = (val - input[0]) / (input[input.length - 1] - input[0]);
  return output[0] + ratio * (output[output.length - 1] - output[0]);
};
const Extrapolation = { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' };
const Easing = { linear: (t) => t, ease: (t) => t, bezier: () => (t) => t };

module.exports = {
  default: { View, Text, ScrollView, FlatList, Image },
  Animated: { View, Text, ScrollView, FlatList, Image },
  useSharedValue,
  useAnimatedStyle,
  useAnimatedGestureHandler,
  useAnimatedScrollHandler,
  useAnimatedRef,
  useDerivedValue,
  useAnimatedReaction,
  useAnimatedProps,
  withTiming,
  withSpring,
  withDecay,
  withDelay,
  withRepeat,
  withSequence,
  runOnJS,
  runOnUI,
  cancelAnimation,
  interpolate,
  Extrapolation,
  Easing,
  useAnimatedSensor: () => ({ sensor: { value: {} } }),
  useScrollViewOffset: () => ({ value: 0 }),
  createAnimatedComponent: (C) => C,
};

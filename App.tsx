// Polyfills para Firebase JS SDK en React Native
import { decode, encode } from 'base-64';
if (!global.btoa) (global as any).btoa = encode;
if (!global.atob) (global as any).atob = decode;
if (!(global as any).DOMException) {
  (global as any).DOMException = class DOMException extends Error {
    constructor(message?: string, public readonly name: string = 'DOMException') { super(message); }
  };
}

import React, { useEffect, useState, Component } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, Text, ScrollView, Platform } from 'react-native';
import * as Font from 'expo-font';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppNavigator from './src/navigation/AppNavigator';
import { logger } from './src/utils/logger';
import UpdateToast from './src/components/UpdateToast';
import * as Notifications from 'expo-notifications';
import { requestNotificationPermissions, scheduleExpenseReminder, cancelExpenseReminder } from './src/utils/notifications';
import { useSettingsStore } from './src/store/settingsStore';
import { loadHouseholdCode } from './src/store/householdStore';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

class ErrorBoundary extends Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { logger.error('ErrorBoundary', error, 'Render'); }
  render() {
    if (this.state.error) {
      const err = this.state.error as Error;
      return (
        <View style={{ flex: 1, backgroundColor: '#0F0F1A', padding: 24, paddingTop: 60 }}>
          <Text style={{ color: '#f87171', fontSize: 18, fontWeight: '700', marginBottom: 12 }}>
            Error al cargar la app
          </Text>
          <ScrollView>
            <Text style={{ color: '#fca5a5', fontSize: 13, fontFamily: 'monospace' }}>
              {err.message}{'\n\n'}{err.stack}
            </Text>
          </ScrollView>
        </View>
      );
    }
    return this.props.children;
  }
}

// Capture unhandled JS errors
const defaultHandler = ErrorUtils.getGlobalHandler();
ErrorUtils.setGlobalHandler((error, isFatal) => {
  logger.error(isFatal ? '[FATAL]' : '[UNHANDLED]', error, 'GlobalErrorHandler');
  defaultHandler(error, isFatal);
});

// Capture unhandled promise rejections
const originalHandler = (global as any).onunhandledrejection;
(global as any).onunhandledrejection = (event: any) => {
  const reason = event?.reason;
  const message = reason instanceof Error ? reason.message : String(reason ?? 'Unknown rejection');
  logger.error('[UNHANDLED PROMISE]', reason instanceof Error ? reason : new Error(message), 'PromiseRejection');
  if (originalHandler) originalHandler(event);
};

export default function App() {
  const [showUpdateToast, setShowUpdateToast] = useState(false);
  const [fontsLoaded, setFontsLoaded] = useState(Platform.OS !== 'web');

  useEffect(() => {
    logger.info('App started');
    checkIfUpdated();
    loadFonts();
    loadHouseholdCode();
    requestNotificationPermissions().then(() => {
      const { expenseReminderEnabled } = useSettingsStore.getState();
      if (expenseReminderEnabled) {
        scheduleExpenseReminder().catch(() => {});
      } else {
        cancelExpenseReminder().catch(() => {});
      }
    });
  }, []);

  async function loadFonts() {
    if (Platform.OS === 'web') {
      // Load from static /fonts/ path to avoid hashed URLs that Netlify can't serve
      await Font.loadAsync({
        Ionicons: '/fonts/Ionicons.ttf',
        MaterialCommunityIcons: '/fonts/MaterialCommunityIcons.ttf',
      });
    } else {
      await Font.loadAsync({
        Ionicons: require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf'),
        MaterialCommunityIcons: require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf'),
      });
    }
    setFontsLoaded(true);
  }

  async function checkIfUpdated() {
    if (Platform.OS === 'web') return;
    try {
      const Updates = await import('expo-updates');
      const updateId = (Updates as any).updateId ?? 'embedded';
      logger.info(`[OTA] start — updateId: ${updateId}`, 'checkIfUpdated');

      // Caso 1: actualización aplicada por nuestro reloadAsync (flag explícito)
      const justUpdated = await AsyncStorage.getItem('just-updated');
      if (justUpdated === 'true') {
        await AsyncStorage.removeItem('just-updated');
        await AsyncStorage.setItem('last-update-date', new Date().toISOString());
        await AsyncStorage.setItem('last-update-id', updateId);
        setShowUpdateToast(true);
        logger.info('[OTA] toast shown (flag)', 'checkIfUpdated');
      } else {
        // Caso 2: actualización aplicada por el sistema nativo (comparar IDs)
        const storedId = await AsyncStorage.getItem('last-update-id');
        logger.info(`[OTA] storedId: ${storedId}`, 'checkIfUpdated');
        if (storedId !== null && storedId !== updateId) {
          await AsyncStorage.setItem('last-update-date', new Date().toISOString());
          setShowUpdateToast(true);
          logger.info('[OTA] toast shown (native update)', 'checkIfUpdated');
        }
        await AsyncStorage.setItem('last-update-id', updateId);
      }

      // Buscar nuevas actualizaciones pendientes
      const check = await (Updates as any).checkForUpdateAsync();
      logger.info(`[OTA] checkForUpdate: isAvailable=${check.isAvailable}`, 'checkIfUpdated');
      if (check.isAvailable) {
        await (Updates as any).fetchUpdateAsync();
        logger.info('[OTA] fetchUpdate done — setting flag + reloading', 'checkIfUpdated');
        await AsyncStorage.setItem('just-updated', 'true');
        await (Updates as any).reloadAsync();
      }
    } catch (e: any) {
      logger.error('[OTA] checkIfUpdated error', e instanceof Error ? e : new Error(String(e)), 'checkIfUpdated');
    }
  }

  if (!fontsLoaded) return null;

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <AppNavigator />
          <UpdateToast visible={showUpdateToast} />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

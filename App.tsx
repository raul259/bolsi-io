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
import { AppAlertHost } from './src/components/AppAlert';
import { AppToastHost } from './src/components/AppToast';
import * as Notifications from 'expo-notifications';
import { requestNotificationPermissions, scheduleExpenseReminder, cancelExpenseReminder, syncVehicleReminders } from './src/utils/notifications';
import { useVehicleStore } from './src/store/vehicleStore';
import { whenHydrated } from './src/utils/hydration';
import { useSettingsStore } from './src/store/settingsStore';
import { useThemeStore } from './src/store/themeStore';
import { loadHouseholdCode, initHouseholdAuth } from './src/store/householdStore';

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
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const isDark = useThemeStore((s) => s.isDark);

  useEffect(() => {
    logger.info('App started');
    checkIfUpdated();
    loadFonts();
    // Red de seguridad: la app nunca se queda en blanco esperando fuentes
    const fontsTimeout = setTimeout(() => setFontsLoaded(true), 4000);
    loadHouseholdCode();
    initHouseholdAuth();
    let unsubs: Array<() => void> = [];
    let unmounted = false;
    (async () => {
      await requestNotificationPermissions();
      // Esperar a los ajustes y vehiculos GUARDADOS: antes de rehidratar,
      // el store devuelve los valores por defecto (recordatorio activado) y
      // se reprogramaria un aviso que el usuario habia desactivado.
      await Promise.all([whenHydrated(useSettingsStore), whenHydrated(useVehicleStore)]);
      if (unmounted) return;

      if (useSettingsStore.getState().expenseReminderEnabled) {
        scheduleExpenseReminder(useSettingsStore.getState().expenseReminderFrequency).catch(() => {});
      } else {
        cancelExpenseReminder().catch(() => {});
      }

      // Avisos de ITV/seguro: se reprograman al cambiar los vehiculos (aqui o
      // desde el otro movil del hogar) o el interruptor de Ajustes.
      const refreshVehicleReminders = () =>
        syncVehicleReminders(
          useVehicleStore.getState().vehicles,
          useSettingsStore.getState().vehicleRemindersEnabled
        );
      refreshVehicleReminders();
      unsubs = [
        useVehicleStore.subscribe(refreshVehicleReminders),
        useSettingsStore.subscribe(refreshVehicleReminders),
      ];
    })().catch((e) => logger.warn(`[Notif] setup: ${e?.message ?? e}`, 'App'));

    return () => {
      unmounted = true;
      clearTimeout(fontsTimeout);
      unsubs.forEach((u) => u());
    };
  }, []);

  async function loadFonts() {
    try {
      if (Platform.OS === 'web') {
        // Load from static /fonts/ path to avoid hashed URLs that Netlify can't serve
        await Font.loadAsync({
          Ionicons: '/fonts/Ionicons.ttf',
          MaterialCommunityIcons: '/fonts/MaterialCommunityIcons.ttf',
          Epilogue_400Regular: '/fonts/Epilogue_400Regular.ttf',
          Epilogue_500Medium: '/fonts/Epilogue_500Medium.ttf',
          Epilogue_600SemiBold: '/fonts/Epilogue_600SemiBold.ttf',
          Epilogue_700Bold: '/fonts/Epilogue_700Bold.ttf',
          Epilogue_800ExtraBold: '/fonts/Epilogue_800ExtraBold.ttf',
        });
      } else {
        await Font.loadAsync({
          Ionicons: require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf'),
          MaterialCommunityIcons: require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf'),
          Epilogue_400Regular: require('./assets/fonts/Epilogue_400Regular.ttf'),
          Epilogue_500Medium: require('./assets/fonts/Epilogue_500Medium.ttf'),
          Epilogue_600SemiBold: require('./assets/fonts/Epilogue_600SemiBold.ttf'),
          Epilogue_700Bold: require('./assets/fonts/Epilogue_700Bold.ttf'),
          Epilogue_800ExtraBold: require('./assets/fonts/Epilogue_800ExtraBold.ttf'),
        });
      }
    } catch (e: any) {
      logger.error('loadFonts error', e instanceof Error ? e : new Error(String(e)), 'loadFonts');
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
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <AppNavigator />
          <UpdateToast visible={showUpdateToast} />
          <AppAlertHost />
          <AppToastHost />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

import React, { useMemo, useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import * as Updates from 'expo-updates';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ColorScheme, font } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useBreakpoint, CONTENT_MAX_WIDTH, SIDEBAR_WIDTH } from '../hooks/useBreakpoint';
import { useExpenseStore } from '../store/expenseStore';
import { useAccountStore } from '../store/accountStore';
import { useFirestoreSync } from '../hooks/useFirestoreSync';
import { whenHydrated } from '../utils/hydration';
import UpdateToast from '../components/UpdateToast';

import HomeScreen from '../screens/HomeScreen';
import AddExpenseScreen from '../screens/AddExpenseScreen';
import ChartsScreen from '../screens/ChartsScreen';
import BudgetScreen from '../screens/BudgetScreen';
import VehicleScreen from '../screens/VehicleScreen';
import HistoryScreen from '../screens/HistoryScreen';
import SettingsScreen from '../screens/SettingsScreen';
import HouseholdScreen from '../screens/HouseholdScreen';
import AccountScreen from '../screens/AccountScreen';
import AddEntryScreen from '../screens/AddEntryScreen';

export type RootTabParamList = {
  Inicio: undefined;
  Historial: undefined;
  Graficas: undefined;
  Presupuesto: undefined;
  Vehiculo: undefined;
  Cuentas: undefined;
};

export type RootStackParamList = {
  Main: undefined;
  AddExpense: { expenseId?: string };
  AddEntry: { entryId?: string; type?: 'ingreso' | 'gasto' };
  Settings: undefined;
  Household: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();
const Stack = createStackNavigator<RootStackParamList>();

function TabNavigator() {
  const COLORS = useColors();
  const { bottom } = useSafeAreaInsets();
  const styles = useMemo(() => makeStyles(COLORS, bottom), [COLORS, bottom]);
  const bp = useBreakpoint();
  const { width: winWidth } = useWindowDimensions();
  const isPhone = bp === 'phone';
  const isDesktop = bp === 'desktop';
  const tabletPad = Math.max(0, (winWidth - (CONTENT_MAX_WIDTH.tablet ?? winWidth)) / 2);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarPosition: isDesktop ? 'left' : 'bottom',
        tabBarLabelPosition: isPhone ? undefined : 'beside-icon',
        tabBarStyle: isDesktop
          ? styles.sideBar
          : isPhone
          ? styles.tabBar
          : [styles.tabBar, { paddingHorizontal: tabletPad }],
        tabBarActiveTintColor: isDesktop ? COLORS.textPrimary : COLORS.primary,
        tabBarInactiveTintColor: isDesktop ? COLORS.textSecondary : COLORS.textMuted,
        tabBarActiveBackgroundColor: isDesktop ? COLORS.bgCardLight : undefined,
        tabBarIconStyle: { marginBottom: 0 },
        tabBarLabelStyle: isPhone ? undefined : styles.tabLabelWide,
        tabBarItemStyle: isDesktop ? styles.sideItem : styles.tabItem,
        // En movil y tablet (6 pestañas) el nombre largo no cabe: etiqueta propia y "Limites"
        tabBarLabel: !isDesktop
          ? ({ color, children }) => (
              <Text style={[isPhone ? styles.tabLabel : styles.tabLabelWide, { color }]} numberOfLines={1} allowFontScaling={false}>
                {route.name === 'Presupuesto' ? 'Límites' : children}
              </Text>
            )
          : undefined,
        tabBarAllowFontScaling: false,
        tabBarIcon: ({ focused, color, size }) => {
          const icons: Record<string, [string, string]> = {
            Inicio: ['home', 'home-outline'],
            Historial: ['list', 'list-outline'],
            Graficas: ['pie-chart', 'pie-chart-outline'],
            Presupuesto: ['wallet', 'wallet-outline'],
            Vehiculo: ['car', 'car-outline'],
            Cuentas: ['book', 'book-outline'],
          };
          const [active, inactive] = icons[route.name] ?? ['help', 'help-outline'];
          return (
            <Ionicons
              name={(focused ? active : inactive) as any}
              size={size}
              color={color}
            />
          );
        },
      })}
    >
      <Tab.Screen name="Inicio" component={HomeScreen} />
      <Tab.Screen name="Historial" component={HistoryScreen} />
      <Tab.Screen name="Graficas" component={ChartsScreen} />
      <Tab.Screen name="Presupuesto" component={BudgetScreen} />
      <Tab.Screen name="Vehiculo" component={VehicleScreen} />
      <Tab.Screen name="Cuentas" component={AccountScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const COLORS = useColors();
  const [showUpdateToast, setShowUpdateToast] = useState(false);
  useFirestoreSync();

  // Generar los recurrentes del mes SOLO cuando cada store haya cargado sus
  // datos de AsyncStorage: la rehidratacion es asincrona y, si se genera
  // antes, el store aun esta vacio y no se crea ningun recurrente.
  useEffect(() => {
    const currentMonth = format(new Date(), 'yyyy-MM');
    whenHydrated(useExpenseStore).then(() =>
      useExpenseStore.getState().seedRecurringForMonth(currentMonth)
    );
    whenHydrated(useAccountStore).then(() =>
      useAccountStore.getState().seedRecurringForMonth(currentMonth)
    );
  }, []);

  // Detectar si esta sesión cargó un update OTA nuevo
  useEffect(() => {
    if (!Updates.isEnabled || Updates.isEmbeddedLaunch) return;
    const currentId = Updates.updateId;
    if (!currentId) return;
    AsyncStorage.getItem('last_seen_update_id').then((lastId) => {
      if (lastId !== currentId) {
        AsyncStorage.setItem('last_seen_update_id', currentId);
        setShowUpdateToast(true);
      }
    });
  }, []);

  // Buscar nuevas actualizaciones OTA en segundo plano
  useEffect(() => {
    if (!Updates.isEnabled) return;
    Updates.checkForUpdateAsync()
      .then(async ({ isAvailable }) => {
        if (isAvailable) await Updates.fetchUpdateAsync();
      })
      .catch(() => {/* sin conexión o en dev, ignorar */});
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          // Web: limita la altura de la tarjeta para que los ScrollView de las pantallas hagan scroll
          cardStyle: Platform.OS === 'web'
            ? ({ flex: 1, height: '100%', minHeight: 0, overflow: 'hidden' } as any)
            : undefined,
        }}
      >
        <Stack.Screen name="Main" component={TabNavigator} />
        <Stack.Screen
          name="AddExpense"
          component={AddExpenseScreen}
          options={{ presentation: 'modal' }}
        />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Household" component={HouseholdScreen} />
        <Stack.Screen
          name="AddEntry"
          component={AddEntryScreen}
          options={{ presentation: 'modal' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
    <UpdateToast visible={showUpdateToast} />
    </View>
  );
}

function makeStyles(C: ColorScheme, bottomInset: number) {
  return StyleSheet.create({
    tabBar: {
      backgroundColor: C.bg,
      borderTopColor: C.border,
      borderTopWidth: 1,
      height: 64 + bottomInset,
      paddingBottom: 6 + bottomInset,
      paddingTop: 6,
    },
    sideBar: {
      backgroundColor: C.bg,
      borderRightColor: C.border,
      borderRightWidth: 1,
      width: SIDEBAR_WIDTH,
      paddingHorizontal: 8,
    },
    sideItem: { borderRadius: 8, paddingHorizontal: 8, justifyContent: 'flex-start' },
    tabItem: { paddingHorizontal: 0 },
    tabLabelWide: { ...font('medium'), fontSize: 14 },
    tabLabel: {
      ...font('medium'),
      fontSize: 11,
      includeFontPadding: false,
    },
  });
}

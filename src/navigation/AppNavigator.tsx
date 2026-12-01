import React, { useMemo, useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import * as Updates from 'expo-updates';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ColorScheme } from '../constants/theme';
import { useColors } from '../hooks/useColors';
import { useExpenseStore } from '../store/expenseStore';
import { useAccountStore } from '../store/accountStore';
import { useFirestoreSync } from '../hooks/useFirestoreSync';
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

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: styles.tabLabel,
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
      <Tab.Screen name="Graficas" component={ChartsScreen} options={{ tabBarLabel: 'Graficas' }} />
      <Tab.Screen name="Presupuesto" component={BudgetScreen} />
      <Tab.Screen name="Vehiculo" component={VehicleScreen} />
      <Tab.Screen name="Cuentas" component={AccountScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const [showUpdateToast, setShowUpdateToast] = useState(false);
  useFirestoreSync();

  // Generar los recurrentes del mes SOLO cuando cada store haya cargado sus
  // datos de AsyncStorage: la rehidratacion es asincrona y, si se genera
  // antes, el store aun esta vacio y no se crea ningun recurrente.
  useEffect(() => {
    const currentMonth = format(new Date(), 'yyyy-MM');
    const whenHydrated = (
      store: typeof useExpenseStore | typeof useAccountStore,
      seed: () => void
    ) => {
      if (store.persist.hasHydrated()) {
        seed();
        return () => {};
      }
      return store.persist.onFinishHydration(seed);
    };
    const unsubExpenses = whenHydrated(useExpenseStore, () =>
      useExpenseStore.getState().seedRecurringForMonth(currentMonth)
    );
    const unsubAccount = whenHydrated(useAccountStore, () =>
      useAccountStore.getState().seedRecurringForMonth(currentMonth)
    );
    return () => {
      unsubExpenses();
      unsubAccount();
    };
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
    <View style={{ flex: 1, backgroundColor: '#000' }}>
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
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
      backgroundColor: C.bgCard,
      borderTopColor: C.border,
      borderTopWidth: 1,
      height: 60 + bottomInset,
      paddingBottom: 8 + bottomInset,
      paddingTop: 8,
    },
    tabLabel: { fontSize: 11 },
  });
}

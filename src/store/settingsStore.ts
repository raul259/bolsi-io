import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CurrencyCode } from '../constants/currencies';

interface SettingsState {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  budgetAlertsEnabled: boolean;
  vehicleRemindersEnabled: boolean;
  expenseReminderEnabled: boolean;
  toggleBudgetAlerts: () => void;
  toggleVehicleReminders: () => void;
  toggleExpenseReminder: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      currency: 'EUR',
      setCurrency: (code) => set({ currency: code }),
      budgetAlertsEnabled: true,
      vehicleRemindersEnabled: true,
      expenseReminderEnabled: true,
      toggleBudgetAlerts: () =>
        set((s) => ({ budgetAlertsEnabled: !s.budgetAlertsEnabled })),
      toggleVehicleReminders: () =>
        set((s) => ({ vehicleRemindersEnabled: !s.vehicleRemindersEnabled })),
      toggleExpenseReminder: () =>
        set((s) => ({ expenseReminderEnabled: !s.expenseReminderEnabled })),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

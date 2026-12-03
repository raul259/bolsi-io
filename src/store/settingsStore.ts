import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CurrencyCode } from '../constants/currencies';
import type { ExpenseReminderFrequency } from '../constants/reminders';
import type { ImportTemplate } from '../utils/importParser';

interface SettingsState {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  importTemplates: Record<string, ImportTemplate>;
  saveImportTemplates: (templates: Record<string, ImportTemplate>) => void;
  removeImportTemplate: (signature: string) => void;
  budgetAlertsEnabled: boolean;
  vehicleRemindersEnabled: boolean;
  expenseReminderEnabled: boolean;
  expenseReminderFrequency: ExpenseReminderFrequency;
  setExpenseReminderFrequency: (f: ExpenseReminderFrequency) => void;
  toggleBudgetAlerts: () => void;
  toggleVehicleReminders: () => void;
  toggleExpenseReminder: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      currency: 'EUR',
      setCurrency: (code) => set({ currency: code }),
      importTemplates: {},
      saveImportTemplates: (templates) =>
        set((s) => ({ importTemplates: { ...s.importTemplates, ...templates } })),
      removeImportTemplate: (signature) =>
        set((s) => {
          const next = { ...s.importTemplates };
          delete next[signature];
          return { importTemplates: next };
        }),
      budgetAlertsEnabled: true,
      vehicleRemindersEnabled: true,
      expenseReminderEnabled: true,
      expenseReminderFrequency: 'cada4h',
      setExpenseReminderFrequency: (f) => set({ expenseReminderFrequency: f }),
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

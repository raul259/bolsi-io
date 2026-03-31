import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface SettingsState {
  budgetAlertsEnabled: boolean;
  vehicleRemindersEnabled: boolean;
  toggleBudgetAlerts: () => void;
  toggleVehicleReminders: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      budgetAlertsEnabled: true,
      vehicleRemindersEnabled: true,
      toggleBudgetAlerts: () =>
        set((s) => ({ budgetAlertsEnabled: !s.budgetAlertsEnabled })),
      toggleVehicleReminders: () =>
        set((s) => ({ vehicleRemindersEnabled: !s.vehicleRemindersEnabled })),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AccountEntry, AccountMonthSummary } from '../types';
import { format, subMonths } from 'date-fns';
import { monthLabel } from '../utils/chartLabels';
import uuid from 'react-native-uuid';
import { syncDelete, syncSet } from '../sync/householdSync';
import { missingRecurringCopies } from '../utils/recurring';
import { useSettingsStore } from './settingsStore';
import { scheduleExpenseReminder } from '../utils/notifications';

interface AccountState {
  entries: AccountEntry[];

  addEntry: (entry: Omit<AccountEntry, 'id'>) => void;
  batchAddEntries: (entries: Omit<AccountEntry, 'id'>[]) => void;
  updateEntry: (id: string, updates: Partial<AccountEntry>) => void;
  deleteEntry: (id: string) => void;
  restoreEntry: (entry: AccountEntry) => void;
  resetAll: () => void;

  getEntriesByMonth: (month: string) => AccountEntry[];
  getMonthSummary: (month: string) => AccountMonthSummary;
  getBalanceEvolution: (months: number) => Array<{
    month: string;
    label: string;
    ingresos: number;
    gastos: number;
    balance: number;
    acumulado: number;
  }>;
  seedRecurringForMonth: (month: string) => void;
}

export const useAccountStore = create<AccountState>()(
  persist(
    (set, get) => ({
      entries: [],

      addEntry: (entry) => {
        const newEntry: AccountEntry = { ...entry, id: uuid.v4() as string };
        set((state) => ({ entries: [...state.entries, newEntry] }));
        syncSet('accountEntries', newEntry);
        // Ya ha anotado un gasto: reiniciar el aviso de "no te olvides" desde ahora
        if (newEntry.type === 'gasto' && useSettingsStore.getState().expenseReminderEnabled) {
          scheduleExpenseReminder().catch(() => {});
        }
      },

      batchAddEntries: (entriesInput) => {
        const newEntries: AccountEntry[] = entriesInput.map((e) => ({ ...e, id: uuid.v4() as string }));
        set((state) => ({ entries: [...state.entries, ...newEntries] }));
        newEntries.forEach((e) => syncSet('accountEntries', e));
      },

      updateEntry: (id, updates) => {
        set((state) => ({
          entries: state.entries.map((e) => (e.id === id ? { ...e, ...updates, id } : e)),
        }));
        const updated = get().entries.find((e) => e.id === id);
        if (updated) syncSet('accountEntries', updated);
      },

      deleteEntry: (id) => {
        set((state) => ({ entries: state.entries.filter((e) => e.id !== id) }));
        syncDelete('accountEntries', id);
      },

      // Deshacer un borrado: mismo id, sin recordatorios
      restoreEntry: (entry) => {
        if (get().entries.some((e) => e.id === entry.id)) return;
        set((state) => ({ entries: [...state.entries, entry] }));
        syncSet('accountEntries', entry);
      },

      resetAll: () => set({ entries: [] }),

      getEntriesByMonth: (month) =>
        get().entries.filter((e) => e.date.startsWith(month)),

      getMonthSummary: (month): AccountMonthSummary => {
        const monthEntries = get().getEntriesByMonth(month);
        let totalIngresos = 0;
        let totalGastos = 0;
        const byCategory: Record<string, number> = {};

        for (const e of monthEntries) {
          if (e.type === 'ingreso') {
            totalIngresos += e.amount;
          } else {
            totalGastos += e.amount;
          }
          byCategory[e.categoryId] = (byCategory[e.categoryId] || 0) + e.amount;
        }

        return {
          month,
          totalIngresos,
          totalGastos,
          balance: totalIngresos - totalGastos,
          byCategory,
        };
      },

      getBalanceEvolution: (months) => {
        let acumulado = 0;
        return Array.from({ length: months }, (_, i) => {
          const date = subMonths(new Date(), months - 1 - i);
          const month = format(date, 'yyyy-MM');
          const label = `${monthLabel(date, false)} ${format(date, 'yy')}`;
          const summary = get().getMonthSummary(month);
          acumulado += summary.balance;
          return {
            month,
            label,
            ingresos: summary.totalIngresos,
            gastos: summary.totalGastos,
            balance: summary.balance,
            acumulado,
          };
        });
      },

      seedRecurringForMonth: (month) => {
        const copies = missingRecurringCopies(get().entries, month);
        if (copies.length === 0) return;
        set((state) => ({ entries: [...state.entries, ...copies] }));
        copies.forEach((c) => syncSet('accountEntries', c));
      },
    }),
    {
      name: 'account-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

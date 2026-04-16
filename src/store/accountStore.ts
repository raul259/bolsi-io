import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AccountEntry, AccountMonthSummary } from '../types';
import { format, subMonths } from 'date-fns';
import uuid from 'react-native-uuid';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useHouseholdStore } from './householdStore';
import { logger } from '../utils/logger';

function getHouseholdCode(): string | null {
  return useHouseholdStore.getState().householdCode;
}

function sanitize<T extends object>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

interface AccountState {
  entries: AccountEntry[];

  addEntry: (entry: Omit<AccountEntry, 'id'>) => void;
  batchAddEntries: (entries: Omit<AccountEntry, 'id'>[]) => void;
  updateEntry: (id: string, updates: Partial<AccountEntry>) => void;
  deleteEntry: (id: string) => void;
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
        const code = getHouseholdCode();
        if (code) {
          setDoc(doc(db, 'households', code, 'accountEntries', newEntry.id), sanitize(newEntry))
            .catch((e) => logger.warn(`[Sync] addEntry: ${e?.message ?? e}`, 'accountStore'));
        }
      },

      batchAddEntries: (entriesInput) => {
        const newEntries: AccountEntry[] = entriesInput.map((e) => ({ ...e, id: uuid.v4() as string }));
        set((state) => ({ entries: [...state.entries, ...newEntries] }));
        const code = getHouseholdCode();
        if (code) {
          Promise.all(
            newEntries.map((e) =>
              setDoc(doc(db, 'households', code, 'accountEntries', e.id), sanitize(e))
                .catch((err) => logger.warn(`[Sync] batchAddEntries: ${err?.message ?? err}`, 'accountStore'))
            )
          );
        }
      },

      updateEntry: (id, updates) => {
        set((state) => ({
          entries: state.entries.map((e) => (e.id === id ? { ...e, ...updates } : e)),
        }));
        const code = getHouseholdCode();
        if (code) {
          const updated = get().entries.find((e) => e.id === id);
          if (updated) {
            setDoc(doc(db, 'households', code, 'accountEntries', id), sanitize(updated))
              .catch((e) => logger.warn(`[Sync] updateEntry: ${e?.message ?? e}`, 'accountStore'));
          }
        }
      },

      deleteEntry: (id) => {
        set((state) => ({ entries: state.entries.filter((e) => e.id !== id) }));
        const code = getHouseholdCode();
        if (code) {
          deleteDoc(doc(db, 'households', code, 'accountEntries', id))
            .catch((e) => logger.warn(`[Sync] deleteEntry: ${e?.message ?? e}`, 'accountStore'));
        }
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
          const label = format(date, 'MMM yy');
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
        const { entries, addEntry } = get();
        const alreadySeeded = entries.some(
          (e) => e.isRecurring && e.date.startsWith(month)
        );
        if (alreadySeeded) return;

        const prevDate = new Date(month + '-01');
        prevDate.setMonth(prevDate.getMonth() - 1);
        const prevMonth = format(prevDate, 'yyyy-MM');

        const prevRecurring = entries.filter(
          (e) => e.isRecurring && e.date.startsWith(prevMonth)
        );

        for (const e of prevRecurring) {
          addEntry({ ...e, date: `${month}-01` });
        }
      },
    }),
    {
      name: 'account-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

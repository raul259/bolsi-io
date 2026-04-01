import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Budget } from '../types';
import uuid from 'react-native-uuid';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useHouseholdStore } from './householdStore';
import { logger } from '../utils/logger';

function getHouseholdCode(): string | null {
  return useHouseholdStore.getState().householdCode;
}

interface BudgetState {
  budgets: Budget[];

  addBudget: (budget: Omit<Budget, 'id'>) => void;
  updateBudget: (id: string, updates: Partial<Budget>) => void;
  deleteBudget: (id: string) => void;
  resetAll: () => void;

  getBudgetsByMonth: (month: string) => Budget[];
  getBudgetForCategory: (categoryId: string, month: string) => Budget | undefined;

  // Calcula el porcentaje gastado vs presupuesto
  getBudgetUsage: (categoryId: string, month: string, spent: number) => {
    budget: number;
    spent: number;
    percent: number;
    isOver: boolean;
    isAlert: boolean;
  } | null;
}

export const useBudgetStore = create<BudgetState>()(
  persist(
    (set, get) => ({
      budgets: [],

      addBudget: (budget) => {
        const newBudget: Budget = { ...budget, id: uuid.v4() as string };
        set((state) => ({ budgets: [...state.budgets, newBudget] }));
        const code = getHouseholdCode();
        if (code) {
          setDoc(doc(db, 'households', code, 'budgets', newBudget.id), newBudget)
            .catch((e) => logger.warn(`[Sync] addBudget: ${e?.message ?? e}`, 'budgetStore'));
        }
      },

      updateBudget: (id, updates) => {
        set((state) => ({
          budgets: state.budgets.map((b) => (b.id === id ? { ...b, ...updates } : b)),
        }));
        const code = getHouseholdCode();
        if (code) {
          const updated = get().budgets.find((b) => b.id === id);
          if (updated) {
            setDoc(doc(db, 'households', code, 'budgets', id), updated)
              .catch((e) => logger.warn(`[Sync] updateBudget: ${e?.message ?? e}`, 'budgetStore'));
          }
        }
      },

      deleteBudget: (id) => {
        set((state) => ({ budgets: state.budgets.filter((b) => b.id !== id) }));
        const code = getHouseholdCode();
        if (code) {
          deleteDoc(doc(db, 'households', code, 'budgets', id))
            .catch((e) => logger.warn(`[Sync] deleteBudget: ${e?.message ?? e}`, 'budgetStore'));
        }
      },

      resetAll: () => set({ budgets: [] }),

      getBudgetsByMonth: (month) => {
        return get().budgets.filter((b) => b.month === month);
      },

      getBudgetForCategory: (categoryId, month) => {
        return get().budgets.find(
          (b) => b.categoryId === categoryId && b.month === month
        );
      },

      getBudgetUsage: (categoryId, month, spent) => {
        const budget = get().getBudgetForCategory(categoryId, month);
        if (!budget) return null;

        const percent = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
        return {
          budget: budget.amount,
          spent,
          percent,
          isOver: percent > 100,
          isAlert: percent >= budget.alertAt,
        };
      },
    }),
    {
      name: 'budgets-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

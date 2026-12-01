import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Budget } from '../types';
import uuid from 'react-native-uuid';
import { syncDelete, syncSet } from '../sync/householdSync';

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
        syncSet('budgets', newBudget);
      },

      updateBudget: (id, updates) => {
        set((state) => ({
          budgets: state.budgets.map((b) => (b.id === id ? { ...b, ...updates, id } : b)),
        }));
        const updated = get().budgets.find((b) => b.id === id);
        if (updated) syncSet('budgets', updated);
      },

      deleteBudget: (id) => {
        set((state) => ({ budgets: state.budgets.filter((b) => b.id !== id) }));
        syncDelete('budgets', id);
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

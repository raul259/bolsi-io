import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Expense, ExpenseFilters, MonthSummary } from '../types';
import { format } from 'date-fns';
import uuid from 'react-native-uuid';
import { getCategoryById } from '../constants/categories';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useHouseholdStore } from './householdStore';
import { logger } from '../utils/logger';
import { sendBudgetAlert } from '../utils/notifications';

function getHouseholdCode(): string | null {
  return useHouseholdStore.getState().householdCode;
}

/** Elimina campos undefined para que Firestore no los rechace */
function sanitize<T extends object>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

interface ExpenseState {
  expenses: Expense[];

  // Acciones CRUD
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  batchAddExpenses: (expenses: Omit<Expense, 'id'>[]) => void;
  updateExpense: (id: string, updates: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;
  resetAll: () => void;

  // Queries
  getExpensesByMonth: (month: string) => Expense[];
  getExpensesByCategory: (categoryId: string, month?: string) => Expense[];
  getFilteredExpenses: (filters: ExpenseFilters) => Expense[];
  getMonthSummary: (month: string) => MonthSummary;
  getTotalByMonth: (month: string) => number;
  getRecurringExpenses: () => Expense[];

  // Gastos recurrentes - genera los del mes actual si no existen
  seedRecurringForMonth: (month: string) => void;
}

function checkBudgetAlert(expense: Expense) {
  // Importación diferida para evitar ciclo de dependencias
  const { useBudgetStore } = require('./budgetStore');
  const budgetStore = useBudgetStore.getState();
  const month = expense.date.slice(0, 7);
  const budget = budgetStore.getBudgetForCategory(expense.categoryId, month);
  if (!budget) return;

  const allExpenses = useExpenseStore.getState().expenses;
  const spent = allExpenses
    .filter((e) => e.categoryId === expense.categoryId && e.date.startsWith(month))
    .reduce((sum, e) => sum + e.amount, 0);

  const prevSpent = spent - expense.amount;
  const prevPercent = (prevSpent / budget.amount) * 100;
  const newPercent = (spent / budget.amount) * 100;

  const thresholds = [budget.alertAt, 100];
  const crossed = thresholds.some((t) => prevPercent < t && newPercent >= t);
  if (!crossed) return;

  const category = getCategoryById(expense.categoryId);
  const categoryName = category?.name ?? expense.categoryId;
  sendBudgetAlert(categoryName, newPercent, spent, budget.amount).catch(() => {});
}

export const useExpenseStore = create<ExpenseState>()(
  persist(
    (set, get) => ({
      expenses: [],

      addExpense: (expense) => {
        const newExpense: Expense = { ...expense, id: uuid.v4() as string };
        set((state) => ({ expenses: [...state.expenses, newExpense] }));
        const code = getHouseholdCode();
        if (code) {
          setDoc(doc(db, 'households', code, 'expenses', newExpense.id), sanitize(newExpense))
            .catch((e) => logger.warn(`[Sync] addExpense: ${e?.message ?? e}`, 'expenseStore'));
        }
        // Comprobar presupuesto tras añadir el gasto
        checkBudgetAlert(newExpense);
      },

      batchAddExpenses: (expensesInput) => {
        const newExpenses: Expense[] = expensesInput.map((e) => ({ ...e, id: uuid.v4() as string }));
        set((state) => ({ expenses: [...state.expenses, ...newExpenses] }));
        const code = getHouseholdCode();
        if (code) {
          Promise.all(
            newExpenses.map((e) =>
              setDoc(doc(db, 'households', code, 'expenses', e.id), sanitize(e))
                .catch((err) => logger.warn(`[Sync] batchAddExpenses: ${err?.message ?? err}`, 'expenseStore'))
            )
          );
        }
      },

      updateExpense: (id, updates) => {
        set((state) => ({
          expenses: state.expenses.map((e) => (e.id === id ? { ...e, ...updates } : e)),
        }));
        const code = getHouseholdCode();
        if (code) {
          const updated = get().expenses.find((e) => e.id === id);
          if (updated) {
            setDoc(doc(db, 'households', code, 'expenses', id), sanitize(updated))
              .catch((e) => logger.warn(`[Sync] updateExpense: ${e?.message ?? e}`, 'expenseStore'));
          }
        }
      },

      deleteExpense: (id) => {
        set((state) => ({ expenses: state.expenses.filter((e) => e.id !== id) }));
        const code = getHouseholdCode();
        if (code) {
          deleteDoc(doc(db, 'households', code, 'expenses', id))
            .catch((e) => logger.warn(`[Sync] deleteExpense: ${e?.message ?? e}`, 'expenseStore'));
        }
      },

      resetAll: () => set({ expenses: [] }),

      getExpensesByMonth: (month) => {
        return get().expenses.filter((e) => e.date.startsWith(month));
      },

      getExpensesByCategory: (categoryId, month) => {
        return get().expenses.filter(
          (e) =>
            e.categoryId === categoryId &&
            (!month || e.date.startsWith(month))
        );
      },

      getFilteredExpenses: (filters) => {
        let result = [...get().expenses];

        if (filters.month) {
          result = result.filter((e) => e.date.startsWith(filters.month!));
        }
        if (filters.categoryId) {
          result = result.filter((e) => e.categoryId === filters.categoryId);
        }
        if (filters.minAmount !== undefined) {
          result = result.filter((e) => e.amount >= filters.minAmount!);
        }
        if (filters.maxAmount !== undefined) {
          result = result.filter((e) => e.amount <= filters.maxAmount!);
        }
        if (filters.search) {
          const q = filters.search.toLowerCase();
          result = result.filter(
            (e) =>
              e.description.toLowerCase().includes(q) ||
              (e.notes && e.notes.toLowerCase().includes(q))
          );
        }

        return result.sort((a, b) => b.date.localeCompare(a.date));
      },

      getMonthSummary: (month): MonthSummary => {
        const monthExpenses = get().getExpensesByMonth(month);
        const byCategory: Record<string, number> = {};
        const byGroup: Record<string, number> = {};

        let recurringTotal = 0;
        let variableTotal = 0;
        let totalSpent = 0;

        for (const e of monthExpenses) {
          totalSpent += e.amount;
          byCategory[e.categoryId] = (byCategory[e.categoryId] || 0) + e.amount;

          const cat = getCategoryById(e.categoryId);
          if (cat) {
            byGroup[cat.group] = (byGroup[cat.group] || 0) + e.amount;
          }

          if (e.isRecurring) {
            recurringTotal += e.amount;
          } else {
            variableTotal += e.amount;
          }
        }

        return {
          month,
          totalSpent,
          byCategory,
          byGroup,
          recurringTotal,
          variableTotal,
        };
      },

      getTotalByMonth: (month) => {
        return get()
          .getExpensesByMonth(month)
          .reduce((sum, e) => sum + e.amount, 0);
      },

      getRecurringExpenses: () => {
        return get().expenses.filter((e) => e.isRecurring);
      },

      // Crea copias de los gastos recurrentes para el mes actual si no existen
      seedRecurringForMonth: (month) => {
        const { expenses, addExpense } = get();
        const alreadySeeded = expenses.some(
          (e) => e.isRecurring && e.date.startsWith(month)
        );
        if (alreadySeeded) return;

        // Busca los recurrentes del mes anterior
        const prevDate = new Date(month + '-01');
        prevDate.setMonth(prevDate.getMonth() - 1);
        const prevMonth = format(prevDate, 'yyyy-MM');

        const prevRecurring = expenses.filter(
          (e) => e.isRecurring && e.date.startsWith(prevMonth)
        );

        for (const e of prevRecurring) {
          addExpense({
            ...e,
            date: `${month}-01`,
          });
        }
      },
    }),
    {
      name: 'gastos-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

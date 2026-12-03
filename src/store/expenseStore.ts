import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Expense, ExpenseFilters, MonthSummary } from '../types';
import uuid from 'react-native-uuid';
import { getCategoryById, GENERAL_BUDGET_ID } from '../constants/categories';
import { syncDelete, syncSet } from '../sync/householdSync';
import { missingRecurringCopies } from '../utils/recurring';
import { useSettingsStore } from './settingsStore';
import { sendBudgetAlert, scheduleExpenseReminder } from '../utils/notifications';

interface ExpenseState {
  expenses: Expense[];

  // Acciones CRUD
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  batchAddExpenses: (expenses: Omit<Expense, 'id'>[]) => void;
  updateExpense: (id: string, updates: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;
  restoreExpense: (expense: Expense) => void;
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

/**
 * Avisa si el gasto hace cruzar el umbral de alerta o el 100% del
 * presupuesto de su categoria. `addedAmount` es lo que este cambio suma a la
 * categoria en ese mes: el importe entero al crear, o la diferencia al editar.
 */
function checkBudgetAlert(expense: Expense, addedAmount: number = expense.amount) {
  if (addedAmount <= 0) return;
  if (!useSettingsStore.getState().budgetAlertsEnabled) return;
  // Importación diferida para evitar ciclo de dependencias
  const { useBudgetStore } = require('./budgetStore');
  const budgetStore = useBudgetStore.getState();
  const month = expense.date.slice(0, 7);
  const allExpenses = useExpenseStore.getState().expenses;
  const monthExpenses = allExpenses.filter((e) => e.date.startsWith(month));

  // Avisa si el gasto cruza el umbral de alerta o el 100% de un presupuesto
  const check = (budget: { amount: number; alertAt: number } | undefined, spent: number, name: string) => {
    if (!budget || budget.amount <= 0) return; // evita dividir entre 0
    const prevPercent = ((spent - addedAmount) / budget.amount) * 100;
    const newPercent = (spent / budget.amount) * 100;
    const crossed = [budget.alertAt, 100].some((t) => prevPercent < t && newPercent >= t);
    if (crossed) sendBudgetAlert(name, newPercent, spent, budget.amount).catch(() => {});
  };

  // Presupuesto de la categoria
  const categorySpent = monthExpenses
    .filter((e) => e.categoryId === expense.categoryId)
    .reduce((sum, e) => sum + e.amount, 0);
  const categoryName = getCategoryById(expense.categoryId)?.name ?? expense.categoryId;
  check(budgetStore.getBudgetForCategory(expense.categoryId, month), categorySpent, categoryName);

  // Presupuesto general: total de gastos del mes
  const totalSpent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  check(budgetStore.getBudgetForCategory(GENERAL_BUDGET_ID, month), totalSpent, 'Presupuesto general');
}

export const useExpenseStore = create<ExpenseState>()(
  persist(
    (set, get) => ({
      expenses: [],

      addExpense: (expense) => {
        const newExpense: Expense = { ...expense, id: uuid.v4() as string };
        set((state) => ({ expenses: [...state.expenses, newExpense] }));
        syncSet('expenses', newExpense);
        // Comprobar presupuesto tras añadir el gasto
        checkBudgetAlert(newExpense);
        // Ya ha anotado un gasto: reiniciar el aviso de "no te olvides" desde ahora
        if (useSettingsStore.getState().expenseReminderEnabled) {
          scheduleExpenseReminder().catch(() => {});
        }
      },

      batchAddExpenses: (expensesInput) => {
        const newExpenses: Expense[] = expensesInput.map((e) => ({ ...e, id: uuid.v4() as string }));
        set((state) => ({ expenses: [...state.expenses, ...newExpenses] }));
        newExpenses.forEach((e) => syncSet('expenses', e));
      },

      updateExpense: (id, updates) => {
        const previous = get().expenses.find((e) => e.id === id);
        set((state) => ({
          expenses: state.expenses.map((e) => (e.id === id ? { ...e, ...updates, id } : e)),
        }));
        const updated = get().expenses.find((e) => e.id === id);
        if (!updated) return;
        syncSet('expenses', updated);
        // Si sigue en la misma categoria y mes, solo cuenta lo que ha subido;
        // si ha cambiado de categoria o de mes, cuenta entero en el nuevo.
        const sameBucket =
          previous &&
          previous.categoryId === updated.categoryId &&
          previous.date.slice(0, 7) === updated.date.slice(0, 7);
        checkBudgetAlert(updated, sameBucket ? updated.amount - previous.amount : updated.amount);
      },

      deleteExpense: (id) => {
        set((state) => ({ expenses: state.expenses.filter((e) => e.id !== id) }));
        syncDelete('expenses', id);
      },

      // Deshacer un borrado: mismo id, sin alertas de presupuesto ni recordatorios
      restoreExpense: (expense) => {
        if (get().expenses.some((e) => e.id === expense.id)) return;
        set((state) => ({ expenses: [...state.expenses, expense] }));
        syncSet('expenses', expense);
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
        const copies = missingRecurringCopies(get().expenses, month);
        if (copies.length === 0) return;
        set((state) => ({ expenses: [...state.expenses, ...copies] }));
        for (const copy of copies) {
          syncSet('expenses', copy);
          checkBudgetAlert(copy);
        }
      },
    }),
    {
      name: 'gastos-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

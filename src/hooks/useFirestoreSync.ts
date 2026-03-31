import { useEffect } from 'react';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useHouseholdStore } from '../store/householdStore';
import { useExpenseStore } from '../store/expenseStore';
import { useBudgetStore } from '../store/budgetStore';
import { useVehicleStore } from '../store/vehicleStore';
import { Expense } from '../types';

export function useFirestoreSync() {
  const householdCode = useHouseholdStore((s) => s.householdCode);

  useEffect(() => {
    if (!householdCode) return;

    const unsubExpenses = onSnapshot(
      collection(db, 'households', householdCode, 'expenses'),
      (snap) => {
        const firestoreExpenses = snap.docs.map((d) => d.data()) as Expense[];
        const firestoreIds = new Set(firestoreExpenses.map((e) => e.id));

        // Keep local expenses that Firestore doesn't have yet (failed to upload)
        const localExpenses = useExpenseStore.getState().expenses;
        const localOnly = localExpenses.filter((e) => !firestoreIds.has(e.id));

        // Re-upload any local expenses missing from Firestore
        for (const e of localOnly) {
          setDoc(doc(db, 'households', householdCode, 'expenses', e.id), e)
            .catch((err) => console.warn('[Sync] re-upload expense:', err));
        }

        // Merge: Firestore is source of truth, but keep local-only items
        useExpenseStore.setState({ expenses: [...firestoreExpenses, ...localOnly] });
      },
      (err) => console.warn('[Sync] expenses error:', err)
    );

    const unsubBudgets = onSnapshot(
      collection(db, 'households', householdCode, 'budgets'),
      (snap) => {
        const firestoreBudgets = snap.docs.map((d) => d.data()) as any[];
        const firestoreIds = new Set(firestoreBudgets.map((b: any) => b.id));
        const localOnly = useBudgetStore.getState().budgets.filter((b: any) => !firestoreIds.has(b.id));

        for (const b of localOnly) {
          setDoc(doc(db, 'households', householdCode, 'budgets', b.id), b)
            .catch((err) => console.warn('[Sync] re-upload budget:', err));
        }

        useBudgetStore.setState({ budgets: [...firestoreBudgets, ...localOnly] });
      },
      (err) => console.warn('[Sync] budgets error:', err)
    );

    const unsubVehicles = onSnapshot(
      collection(db, 'households', householdCode, 'vehicles'),
      (snap) => {
        const vehicles = snap.docs.map((d) => d.data()) as any[];
        const current = useVehicleStore.getState();
        useVehicleStore.setState({
          vehicles,
          activeVehicleId:
            current.activeVehicleId ??
            (vehicles.length > 0 ? vehicles[0].id : null),
        });
      },
      (err) => console.warn('[Sync] vehicles error:', err)
    );

    const unsubHousehold = onSnapshot(
      doc(db, 'households', householdCode),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          useHouseholdStore.getState().setMembers(data.members || []);
        }
      },
      (err) => console.warn('[Sync] household error:', err)
    );

    return () => {
      unsubExpenses();
      unsubBudgets();
      unsubVehicles();
      unsubHousehold();
    };
  }, [householdCode]);
}

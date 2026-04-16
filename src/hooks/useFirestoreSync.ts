import { useEffect } from 'react';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useHouseholdStore } from '../store/householdStore';
import { useExpenseStore } from '../store/expenseStore';
import { useBudgetStore } from '../store/budgetStore';
import { useVehicleStore } from '../store/vehicleStore';
import { useAccountStore } from '../store/accountStore';
import { AccountEntry, Expense } from '../types';
import { logger } from '../utils/logger';

function sanitize<T extends object>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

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
          setDoc(doc(db, 'households', householdCode, 'expenses', e.id), sanitize(e))
            .catch((err) => logger.warn(`[Sync] re-upload expense: ${err?.message ?? err}`, 'useFirestoreSync'));
        }

        // Merge: Firestore is source of truth, but keep local-only items
        useExpenseStore.setState({ expenses: [...firestoreExpenses, ...localOnly] });
      },
      (err) => logger.error('[Sync] expenses error', err, 'useFirestoreSync')
    );

    const unsubBudgets = onSnapshot(
      collection(db, 'households', householdCode, 'budgets'),
      (snap) => {
        const firestoreBudgets = snap.docs.map((d) => d.data()) as any[];
        const firestoreIds = new Set(firestoreBudgets.map((b: any) => b.id));
        const localOnly = useBudgetStore.getState().budgets.filter((b: any) => !firestoreIds.has(b.id));

        for (const b of localOnly) {
          setDoc(doc(db, 'households', householdCode, 'budgets', b.id), sanitize(b))
            .catch((err) => logger.warn(`[Sync] re-upload budget: ${err?.message ?? err}`, 'useFirestoreSync'));
        }

        useBudgetStore.setState({ budgets: [...firestoreBudgets, ...localOnly] });
      },
      (err) => logger.error('[Sync] budgets error', err, 'useFirestoreSync')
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
      (err) => logger.error('[Sync] vehicles error', err, 'useFirestoreSync')
    );

    const unsubHousehold = onSnapshot(
      doc(db, 'households', householdCode),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          useHouseholdStore.getState().setMembers(data.members || []);
        }
      },
      (err) => logger.error('[Sync] household error', err, 'useFirestoreSync')
    );

    const unsubAccountEntries = onSnapshot(
      collection(db, 'households', householdCode, 'accountEntries'),
      (snap) => {
        const firestoreEntries = snap.docs.map((d) => d.data()) as AccountEntry[];
        const firestoreIds = new Set(firestoreEntries.map((e) => e.id));
        const localOnly = useAccountStore.getState().entries.filter((e) => !firestoreIds.has(e.id));

        for (const e of localOnly) {
          setDoc(doc(db, 'households', householdCode, 'accountEntries', e.id), e)
            .catch((err) => logger.warn(`[Sync] re-upload accountEntry: ${err?.message ?? err}`, 'useFirestoreSync'));
        }

        useAccountStore.setState({ entries: [...firestoreEntries, ...localOnly] });
      },
      (err) => logger.error('[Sync] accountEntries error', err, 'useFirestoreSync')
    );

    return () => {
      unsubExpenses();
      unsubBudgets();
      unsubVehicles();
      unsubHousehold();
      unsubAccountEntries();
    };
  }, [householdCode]);
}

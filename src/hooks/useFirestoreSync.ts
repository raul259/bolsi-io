import { useEffect } from 'react';
import { AppState } from 'react-native';
import { collection, doc, getDoc, getDocs } from '../config/firestoreRest';
import { useHouseholdStore, membersMapToList, MembersMap } from '../store/householdStore';
import { useExpenseStore } from '../store/expenseStore';
import { useBudgetStore } from '../store/budgetStore';
import { useVehicleStore } from '../store/vehicleStore';
import { useAccountStore } from '../store/accountStore';
import { AccountEntry, Budget, Expense, Vehicle } from '../types';
import { flushPending, mergeRemote, SyncCollection } from '../sync/householdSync';
import { logger } from '../utils/logger';

// La API REST de Firestore no tiene listeners en tiempo real (onSnapshot):
// se sincroniza pidiendo los datos por HTTP normal cada cierto tiempo, al
// abrir la app y al volver a primer plano. El cambio del otro dispositivo
// tarda hasta POLL_INTERVAL_MS en verse, en vez de instantaneo.
//
// Coste: cada sondeo LEE todos los documentos de las 4 colecciones (cada
// documento cuenta como una lectura en la facturacion de Firestore). Por eso
// solo se sondea con la app en primer plano.
const POLL_INTERVAL_MS = 20000;

export function useFirestoreSync() {
  const householdCode = useHouseholdStore((s) => s.householdCode);

  useEffect(() => {
    if (!householdCode) return;
    const code = householdCode;
    let cancelled = false;
    let running = false;
    // Tras cada await se comprueba que seguimos en el mismo hogar: si el
    // usuario ha salido mientras llegaba la respuesta, no se deben volver a
    // escribir los datos del hogar en los stores ya vaciados.
    const stillActive = () => !cancelled && useHouseholdStore.getState().householdCode === code;

    async function fetchMerged<T extends { id: string }>(col: SyncCollection, local: T[]): Promise<T[] | null> {
      const snap = await getDocs(collection('households', code, col));
      const merged = await mergeRemote(col, snap.docs.map((d) => d.data() as T), local);
      return stillActive() ? merged : null;
    }

    const tasks: Array<[string, () => Promise<void>]> = [
      ['pending', flushPending],
      ['expenses', async () => {
        const expenses = await fetchMerged<Expense>('expenses', useExpenseStore.getState().expenses);
        if (expenses) useExpenseStore.setState({ expenses });
      }],
      ['budgets', async () => {
        const budgets = await fetchMerged<Budget>('budgets', useBudgetStore.getState().budgets);
        if (budgets) useBudgetStore.setState({ budgets });
      }],
      ['vehicles', async () => {
        const vehicles = await fetchMerged<Vehicle>('vehicles', useVehicleStore.getState().vehicles);
        if (!vehicles) return;
        const { activeVehicleId } = useVehicleStore.getState();
        const activeStillExists = vehicles.some((v) => v.id === activeVehicleId);
        useVehicleStore.setState({
          vehicles,
          activeVehicleId: activeStillExists ? activeVehicleId : vehicles[0]?.id ?? null,
        });
      }],
      ['accountEntries', async () => {
        const entries = await fetchMerged<AccountEntry>('accountEntries', useAccountStore.getState().entries);
        if (entries) useAccountStore.setState({ entries });
      }],
      ['household', async () => {
        const snap = await getDoc(doc('households', code));
        if (!snap.exists || !stillActive()) return;
        const data = snap.data() as { members?: MembersMap };
        useHouseholdStore.getState().setMembers(membersMapToList(data.members));
      }],
    ];

    async function syncAll() {
      // Evita sondeos solapados (intervalo + volver a primer plano a la vez)
      if (running || AppState.currentState === 'background') return;
      running = true;
      try {
        for (const [name, task] of tasks) {
          if (!stillActive()) return;
          try {
            await task();
          } catch (err: any) {
            logger.warn(`[Sync] ${name} failed: ${err?.message ?? err}`, 'useFirestoreSync');
          }
        }
      } finally {
        running = false;
      }
    }

    syncAll();
    const interval = setInterval(syncAll, POLL_INTERVAL_MS);
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncAll();
    });

    return () => {
      cancelled = true;
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [householdCode]);
}

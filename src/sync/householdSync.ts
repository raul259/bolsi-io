import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteDoc, doc, setDoc } from '../config/firestoreRest';
import { useHouseholdStore } from '../store/householdStore';
import { logger } from '../utils/logger';

// ============================================================
// SINCRONIZACION DEL HOGAR COMPARTIDO — cola de escrituras pendientes
// ============================================================
//
// Cada alta/edicion/borrado local se apunta en una cola persistida y se
// intenta enviar a Firestore. Solo sale de la cola cuando Firestore confirma.
// Al sondear los datos remotos (useFirestoreSync) se combinan asi:
//
//   resultado = remoto − borrados pendientes + altas/ediciones pendientes
//
// Lo que esta en local pero ni en remoto ni en la cola se ha borrado desde
// OTRO dispositivo, asi que se descarta. Antes se volvia a subir ("re-upload
// de lo que falta"), con lo que un borrado hecho en un movil reaparecia en
// cuanto el otro sondeaba, y un borrado sin conexion volvia en el siguiente
// sondeo.

export type SyncCollection = 'expenses' | 'budgets' | 'vehicles' | 'accountEntries';

type PendingOp = { op: 'set'; data: { id: string } } | { op: 'delete' };

interface QueueState {
  /** Hogar al que pertenecen las operaciones pendientes. */
  code: string | null;
  ops: Record<string, PendingOp>; // clave: `${coleccion}/${id}`
}

const STORAGE_KEY = 'household-sync-queue-v1';

let state: QueueState = { code: null, ops: {} };
let loaded: Promise<void> | null = null;
/**
 * Colecciones que aun no se han reconciliado con el hogar actual. En la
 * primera combinacion tras entrar en un hogar (o tras actualizar desde una
 * version sin cola) lo que solo esta en local se SUBE en vez de descartarse:
 * son datos propios que aun no estan en el hogar, no borrados remotos.
 */
let unreconciled = new Set<SyncCollection>();

const ALL_COLLECTIONS: SyncCollection[] = ['expenses', 'budgets', 'vehicles', 'accountEntries'];

function currentCode(): string | null {
  return useHouseholdStore.getState().householdCode;
}

function key(col: SyncCollection, id: string): string {
  return `${col}/${id}`;
}

function ensureLoaded(): Promise<void> {
  if (!loaded) {
    loaded = AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) state = JSON.parse(raw);
      })
      .catch((e) => logger.warn(`[Sync] cargar cola: ${e?.message ?? e}`, 'householdSync'));
  }
  return loaded;
}

function persist(): void {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch((e) =>
    logger.warn(`[Sync] guardar cola: ${e?.message ?? e}`, 'householdSync')
  );
}

/** Alinea la cola con el hogar activo: si ha cambiado, empieza de cero. */
function alignWithHousehold(code: string | null): void {
  if (state.code === code) return;
  state = { code, ops: {} };
  unreconciled = new Set(code ? ALL_COLLECTIONS : []);
  persist();
}

async function send(col: SyncCollection, id: string, op: PendingOp, code: string): Promise<void> {
  const ref = doc('households', code, col, id);
  if (op.op === 'set') await setDoc(ref, op.data);
  else await deleteDoc(ref);
}

async function enqueue(col: SyncCollection, id: string, op: PendingOp): Promise<void> {
  const code = currentCode();
  if (!code) return; // modo local: nada que sincronizar
  await ensureLoaded();
  alignWithHousehold(code);
  state.ops[key(col, id)] = op;
  persist();
  await push(col, id, op, code);
}

/** Envia una operacion ya apuntada en la cola y la retira si se confirma. */
async function push(col: SyncCollection, id: string, op: PendingOp, code: string): Promise<void> {
  const k = key(col, id);
  try {
    await send(col, id, op, code);
    // Solo se retira si nadie ha encolado otra operacion mas nueva entretanto
    if (state.code === code && state.ops[k] === op) {
      delete state.ops[k];
      persist();
    }
  } catch (e: any) {
    logger.warn(`[Sync] ${op.op} ${k} pendiente: ${e?.message ?? e}`, 'householdSync');
  }
}

/** Crea o sustituye un documento del hogar (no hace nada sin hogar activo). */
export function syncSet<T extends { id: string }>(col: SyncCollection, item: T): void {
  void enqueue(col, item.id, { op: 'set', data: item });
}

/** Borra un documento del hogar (no hace nada sin hogar activo). */
export function syncDelete(col: SyncCollection, id: string): void {
  void enqueue(col, id, { op: 'delete' });
}

/** Reintenta todas las operaciones pendientes. */
export async function flushPending(): Promise<void> {
  const code = currentCode();
  if (!code) return;
  await ensureLoaded();
  alignWithHousehold(code);
  for (const [k, op] of Object.entries(state.ops)) {
    const slash = k.indexOf('/');
    const col = k.slice(0, slash) as SyncCollection;
    const id = k.slice(slash + 1);
    try {
      await send(col, id, op, code);
      if (state.code === code && state.ops[k] === op) delete state.ops[k];
    } catch (e: any) {
      logger.warn(`[Sync] reintento ${k}: ${e?.message ?? e}`, 'householdSync');
    }
  }
  persist();
}

/**
 * Combina los documentos remotos con las operaciones locales pendientes.
 * Ver el comentario de cabecera para la regla aplicada.
 */
export async function mergeRemote<T extends { id: string }>(
  col: SyncCollection,
  remote: T[],
  local: T[]
): Promise<T[]> {
  const code = currentCode();
  await ensureLoaded();
  alignWithHousehold(code);

  if (code && unreconciled.has(col)) {
    unreconciled.delete(col);
    const remoteIds = new Set(remote.map((r) => r.id));
    for (const item of local) {
      if (remoteIds.has(item.id)) continue;
      // Se apunta en la cola de forma sincrona para que ya cuente en la
      // combinacion de abajo; el envio va en segundo plano.
      const op: PendingOp = { op: 'set', data: item };
      state.ops[key(col, item.id)] = op;
      void push(col, item.id, op, code);
    }
    persist();
  }

  const byId = new Map(remote.map((r) => [r.id, r]));
  const prefix = `${col}/`;
  for (const [k, op] of Object.entries(state.ops)) {
    if (!k.startsWith(prefix)) continue;
    const id = k.slice(prefix.length);
    if (op.op === 'delete') byId.delete(id);
    else byId.set(id, op.data as T);
  }
  return [...byId.values()];
}

/** Olvida la cola (al salir del hogar). */
export function resetSyncQueue(): void {
  alignWithHousehold(null);
}

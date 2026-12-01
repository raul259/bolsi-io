import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createDoc, doc, fieldPath, getDoc, setDoc, updateFields } from '../config/firestoreRest';
import { ensureIdToken } from '../utils/firebaseAuthRest';
import { resetSyncQueue } from '../sync/householdSync';
import { logger } from '../utils/logger';
import { AccountEntry, Budget, Expense, Vehicle } from '../types';

const HOUSEHOLD_CODE_KEY = 'household-code-secure';
// Fallback en AsyncStorage: solo se usa si expo-secure-store no esta
// disponible (p.ej. un build nativo anterior a este cambio recibiendo el
// bundle por OTA). Import diferido (dynamic import) para no resolver el
// modulo nativo al cargar el bundle si no existe en el binario instalado.
const HOUSEHOLD_CODE_FALLBACK_KEY = 'household-code-fallback';

async function persistHouseholdCode(code: string | null): Promise<void> {
  try {
    const SecureStore = await import('expo-secure-store');
    if (code) {
      await SecureStore.setItemAsync(HOUSEHOLD_CODE_KEY, code);
    } else {
      await SecureStore.deleteItemAsync(HOUSEHOLD_CODE_KEY);
    }
    await AsyncStorage.removeItem(HOUSEHOLD_CODE_FALLBACK_KEY);
  } catch {
    try {
      if (code) {
        await AsyncStorage.setItem(HOUSEHOLD_CODE_FALLBACK_KEY, code);
      } else {
        await AsyncStorage.removeItem(HOUSEHOLD_CODE_FALLBACK_KEY);
      }
    } catch {
      // ni SecureStore ni AsyncStorage disponibles — el codigo solo vivira
      // en memoria durante esta sesion.
    }
  }
}

/** Debe llamarse una vez al arrancar la app para recuperar el codigo del hogar. */
export async function loadHouseholdCode(): Promise<void> {
  try {
    const SecureStore = await import('expo-secure-store');
    const code = await SecureStore.getItemAsync(HOUSEHOLD_CODE_KEY);
    if (code) {
      useHouseholdStore.setState({ householdCode: code });
      return;
    }
  } catch {
    // expo-secure-store no disponible en este build — probar fallback
  }
  try {
    const code = await AsyncStorage.getItem(HOUSEHOLD_CODE_FALLBACK_KEY);
    if (code) useHouseholdStore.setState({ householdCode: code });
  } catch {
    // sin codigo persistido — no hay hogar activo al arrancar
  }
}

/**
 * Debe llamarse una vez al arrancar la app. Inicia sesion anonima (via API
 * REST de Firebase Auth) si no existe ya una — esto da a cada dispositivo
 * un UID estable que las reglas de Firestore usan para comprobar membresia
 * real del hogar (en vez de confiar solo en "conoces el codigo").
 */
export async function initHouseholdAuth(): Promise<void> {
  try {
    const { uid } = await ensureIdToken();
    useHouseholdStore.setState({ uid });
  } catch {
    // sin auth no se podra crear/unirse a un hogar, pero el resto de la
    // app (modo local) sigue funcionando con normalidad.
  }
}

export interface HouseholdMember {
  uid: string;
  name: string;
  joinedAt: string;
}

export type MembersMap = Record<string, { name: string; joinedAt: string }>;

export function membersMapToList(map: MembersMap | undefined): HouseholdMember[] {
  return Object.entries(map ?? {}).map(([uid, m]) => ({ uid, ...m }));
}

export interface HouseholdInitialData {
  expenses: Expense[];
  budgets: Budget[];
  vehicles: Vehicle[];
  accountEntries: AccountEntry[];
}

interface HouseholdState {
  householdCode: string | null;
  uid: string | null;
  deviceName: string;
  members: HouseholdMember[];

  setDeviceName: (name: string) => void;
  setMembers: (members: HouseholdMember[]) => void;

  /** Crea un hogar nuevo subiendo los datos locales actuales. Devuelve el codigo. */
  createHousehold: (initial: HouseholdInitialData) => Promise<string>;

  /**
   * Se une a un hogar existente. Los datos del hogar (y los locales que aun
   * no esten en el) los trae/sube useFirestoreSync al activarse el codigo.
   */
  joinHousehold: (code: string) => Promise<{ success: boolean; error?: string }>;

  leaveHousehold: () => void;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_CODE_ATTEMPTS = 5;

function generateCode(): string {
  return Array.from({ length: 6 }, () =>
    CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  ).join('');
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

/** Ejecuta las tareas con un maximo de `limit` peticiones simultaneas. */
async function runLimited(tasks: Array<() => Promise<void>>, limit = 8): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const task = tasks[next++];
      await task();
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
}

/** UID de la sesion anonima actual (la crea si hace falta). */
async function currentUid(set: (partial: Partial<HouseholdState>) => void): Promise<string> {
  const { uid } = await ensureIdToken();
  set({ uid });
  return uid;
}

export const useHouseholdStore = create<HouseholdState>()(
  persist(
    (set, get) => ({
      householdCode: null,
      uid: null,
      deviceName: 'Mi movil',
      members: [],

      setDeviceName: (name) => set({ deviceName: name }),
      setMembers: (members) => set({ members }),

      createHousehold: async (initial) => {
        const uid = await currentUid(set);
        const memberEntry = { name: get().deviceName, joinedAt: new Date().toISOString() };

        // Subir a Firestore primero, luego activar localmente. Se exige que
        // el documento NO exista: si el codigo aleatorio coincide con un hogar
        // ya creado se prueba otro, en vez de intentar sobrescribirlo.
        let code: string | null = null;
        for (let i = 0; i < MAX_CODE_ATTEMPTS && !code; i++) {
          const candidate = generateCode();
          const created = await withRetry(() =>
            createDoc(doc('households', candidate), {
              createdAt: new Date().toISOString(),
              members: { [uid]: memberEntry },
            })
          );
          if (created) code = candidate;
        }
        if (!code) throw new Error('No se pudo generar un codigo de hogar libre');

        const householdCode = code;
        const uploads: Array<() => Promise<void>> = [];
        const add = (col: string, items: Array<{ id: string }>) => {
          for (const item of items) {
            uploads.push(() => withRetry(() => setDoc(doc('households', householdCode, col, item.id), item)));
          }
        };
        add('expenses', initial.expenses);
        add('budgets', initial.budgets);
        add('vehicles', initial.vehicles);
        add('accountEntries', initial.accountEntries);
        await runLimited(uploads);

        set({ householdCode, members: [{ uid, ...memberEntry }] });
        await persistHouseholdCode(householdCode);
        return householdCode;
      },

      joinHousehold: async (rawCode) => {
        const uid = await currentUid(set);
        const code = rawCode.trim().toUpperCase();
        const householdRef = doc('households', code);

        const snap = await withRetry(() => getDoc(householdRef));
        if (!snap.exists) return { success: false, error: 'Codigo no encontrado' };

        // Solo se escribe la entrada propia (members.<uid>): no se reescribe
        // el mapa entero, que fallaria (reglas) o pisaria a otro miembro si
        // alguien se une o sale a la vez.
        const memberEntry = { name: get().deviceName, joinedAt: new Date().toISOString() };
        await withRetry(() => updateFields(householdRef, { [fieldPath('members', uid)]: memberEntry }));

        const data = snap.data() as { members?: MembersMap };
        set({ householdCode: code, members: membersMapToList({ ...data.members, [uid]: memberEntry }) });
        await persistHouseholdCode(code);
        return { success: true };
      },

      leaveHousehold: () => {
        const { householdCode, uid } = get();
        set({ householdCode: null, members: [] });
        resetSyncQueue();
        persistHouseholdCode(null).catch(() => {});

        // Quitarse a uno mismo de los miembros en Firestore para que las
        // reglas y los demas dispositivos reflejen la salida real. Si falla
        // (sin conexion, etc.) no bloquea la salida local.
        if (householdCode && uid) {
          updateFields(doc('households', householdCode), {}, [fieldPath('members', uid)]).catch((e) =>
            logger.warn(`[Hogar] salir de members: ${e?.message ?? e}`, 'householdStore')
          );
        }
      },
    }),
    {
      name: 'household-storage',
      storage: createJSONStorage(() => AsyncStorage),
      // v1: los miembros pasaron de {deviceId,...} a {uid,...}. Los guardados
      // con la forma antigua no tienen uid; se descartan y el sondeo los
      // vuelve a traer de Firestore.
      version: 1,
      migrate: (persisted) => ({ ...(persisted as object), members: [] }) as unknown as HouseholdState,
      // householdCode NO se persiste aqui: vive en SecureStore (ver
      // persistHouseholdCode/loadHouseholdCode) porque es la credencial de
      // acceso al hogar compartido y AsyncStorage no esta cifrado.
      partialize: (state) => ({
        deviceName: state.deviceName,
        members: state.members,
      }),
      // Instalaciones previas a este cambio podian tener householdCode
      // guardado en AsyncStorage (sin cifrar). Al rehidratar, ignoramos
      // ese valor: la unica fuente de verdad pasa a ser SecureStore via
      // loadHouseholdCode().
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...(persistedState as object),
        householdCode: currentState.householdCode,
      }),
    }
  )
);

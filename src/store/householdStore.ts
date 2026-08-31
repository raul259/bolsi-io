import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  doc, getDoc, setDoc, collection, getDocs,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import uuid from 'react-native-uuid';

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

export interface HouseholdMember {
  deviceId: string;
  name: string;
  joinedAt: string;
}

interface HouseholdState {
  householdCode: string | null;
  deviceId: string;
  deviceName: string;
  members: HouseholdMember[];

  setDeviceName: (name: string) => void;
  setMembers: (members: HouseholdMember[]) => void;

  createHousehold: (
    initialExpenses: any[],
    initialBudgets: any[],
    initialVehicles: any[],
    initialAccountEntries?: any[]
  ) => Promise<string>;

  joinHousehold: (code: string) => Promise<{
    success: boolean;
    error?: string;
    expenses: any[];
    budgets: any[];
    vehicles: any[];
    accountEntries?: any[];
  }>;

  leaveHousehold: () => void;
}

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
}

function withTimeout<T>(promise: Promise<T>, ms = 20000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('timeout')), ms)
    ),
  ]);
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 3, ms = 20000): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await withTimeout(fn(), ms);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

export const useHouseholdStore = create<HouseholdState>()(
  persist(
    (set, get) => ({
      householdCode: null,
      deviceId: uuid.v4() as string,
      deviceName: 'Mi movil',
      members: [],

      setDeviceName: (name) => set({ deviceName: name }),
      setMembers: (members) => set({ members }),

      createHousehold: async (initialExpenses, initialBudgets, initialVehicles, initialAccountEntries: any[] = []) => {
        const code = generateCode();
        const { deviceId, deviceName } = get();
        const member: HouseholdMember = {
          deviceId,
          name: deviceName,
          joinedAt: new Date().toISOString(),
        };

        // Subir a Firestore primero, luego activar localmente
        await withRetry(() => setDoc(doc(db, 'households', code), {
          createdAt: new Date().toISOString(),
          members: [member],
        }));

        const uploads: Promise<void>[] = [];
        for (const e of initialExpenses) {
          uploads.push(setDoc(doc(db, 'households', code, 'expenses', e.id), e));
        }
        for (const b of initialBudgets) {
          uploads.push(setDoc(doc(db, 'households', code, 'budgets', b.id), b));
        }
        for (const v of initialVehicles) {
          uploads.push(setDoc(doc(db, 'households', code, 'vehicles', v.id), v));
        }
        for (const a of initialAccountEntries) {
          uploads.push(setDoc(doc(db, 'households', code, 'accountEntries', a.id), a));
        }
        await withRetry(() => Promise.all(uploads));

        set({ householdCode: code, members: [member] });
        await persistHouseholdCode(code);
        return code;
      },

      joinHousehold: async (rawCode) => {
        const code = rawCode.trim().toUpperCase();
        const { deviceId, deviceName } = get();

        const householdRef = doc(db, 'households', code);
        const snap = await withRetry(() => getDoc(householdRef));

        if (!snap.exists()) {
          return { success: false, error: 'Codigo no encontrado', expenses: [], budgets: [], vehicles: [] };
        }

        const data = snap.data();
        const member: HouseholdMember = {
          deviceId,
          name: deviceName,
          joinedAt: new Date().toISOString(),
        };
        const existingMembers: HouseholdMember[] = (data.members || []).filter(
          (m: HouseholdMember) => m.deviceId !== deviceId
        );
        const members = [...existingMembers, member];

        await withRetry(() => setDoc(householdRef, { ...data, members }, { merge: true }));

        // Descargar datos existentes del hogar
        const [expSnap, budSnap, vehSnap, accSnap] = await withRetry(() => Promise.all([
          getDocs(collection(db, 'households', code, 'expenses')),
          getDocs(collection(db, 'households', code, 'budgets')),
          getDocs(collection(db, 'households', code, 'vehicles')),
          getDocs(collection(db, 'households', code, 'accountEntries')),
        ]));

        set({ householdCode: code, members });
        await persistHouseholdCode(code);
        return {
          success: true,
          expenses: expSnap.docs.map((d) => d.data()),
          budgets: budSnap.docs.map((d) => d.data()),
          vehicles: vehSnap.docs.map((d) => d.data()),
          accountEntries: accSnap.docs.map((d) => d.data()),
        };
      },

      leaveHousehold: () => {
        set({ householdCode: null, members: [] });
        persistHouseholdCode(null).catch(() => {});
      },
    }),
    {
      name: 'household-storage',
      storage: createJSONStorage(() => AsyncStorage),
      // householdCode NO se persiste aqui: vive en SecureStore (ver
      // persistHouseholdCode/loadHouseholdCode) porque es la credencial de
      // acceso al hogar compartido y AsyncStorage no esta cifrado.
      partialize: (state) => ({
        deviceId: state.deviceId,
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

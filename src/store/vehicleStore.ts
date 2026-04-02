import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Vehicle } from '../types';
import uuid from 'react-native-uuid';
import { parseISO } from 'date-fns';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useHouseholdStore } from './householdStore';
import { logger } from '../utils/logger';

function getHouseholdCode(): string | null {
  return useHouseholdStore.getState().householdCode;
}

/** Elimina campos undefined para que Firestore no los rechace */
function sanitize<T extends object>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

interface VehicleState {
  vehicles: Vehicle[];
  activeVehicleId: string | null;

  addVehicle: (vehicle: Omit<Vehicle, 'id'>) => void;
  updateVehicle: (id: string, updates: Partial<Vehicle>) => void;
  deleteVehicle: (id: string) => void;
  setActiveVehicle: (id: string) => void;
  resetAll: () => void;
  getActiveVehicle: () => Vehicle | undefined;
  updateKm: (vehicleId: string, newKm: number) => void;

  // Calcula el consumo medio (L/100km) basado en repostajes
  getAverageFuelConsumption: (vehicleId: string) => number | null;

  // Alertas: ITV, seguro, revision
  getUpcomingAlerts: (vehicleId: string) => VehicleAlert[];
}

export interface VehicleAlert {
  type: 'itv' | 'seguro' | 'revision' | 'revision_km';
  label: string;
  daysRemaining?: number;
  kmRemaining?: number;
  isUrgent: boolean;
}

export const useVehicleStore = create<VehicleState>()(
  persist(
    (set, get) => ({
      vehicles: [],
      activeVehicleId: null,

      addVehicle: (vehicle) => {
        const newVehicle: Vehicle = { ...vehicle, id: uuid.v4() as string };
        set((state) => ({
          vehicles: [...state.vehicles, newVehicle],
          activeVehicleId: state.activeVehicleId ?? newVehicle.id,
        }));
        const code = getHouseholdCode();
        if (code) {
          setDoc(doc(db, 'households', code, 'vehicles', newVehicle.id), sanitize(newVehicle))
            .catch((e) => logger.warn(`[Sync] addVehicle: ${e?.message ?? e}`, 'vehicleStore'));
        }
      },

      updateVehicle: (id, updates) => {
        set((state) => ({
          vehicles: state.vehicles.map((v) => (v.id === id ? { ...v, ...updates } : v)),
        }));
        const code = getHouseholdCode();
        if (code) {
          const updated = get().vehicles.find((v) => v.id === id);
          if (updated) {
            setDoc(doc(db, 'households', code, 'vehicles', id), sanitize(updated))
              .catch((e) => logger.warn(`[Sync] updateVehicle: ${e?.message ?? e}`, 'vehicleStore'));
          }
        }
      },

      deleteVehicle: (id) => {
        set((state) => {
          const remaining = state.vehicles.filter((v) => v.id !== id);
          return {
            vehicles: remaining,
            activeVehicleId:
              state.activeVehicleId === id ? remaining[0]?.id ?? null : state.activeVehicleId,
          };
        });
        const code = getHouseholdCode();
        if (code) {
          deleteDoc(doc(db, 'households', code, 'vehicles', id))
            .catch((e) => logger.warn(`[Sync] deleteVehicle: ${e?.message ?? e}`, 'vehicleStore'));
        }
      },

      setActiveVehicle: (id) => set({ activeVehicleId: id }),

      resetAll: () => set({ vehicles: [], activeVehicleId: null }),

      getActiveVehicle: () => {
        const { vehicles, activeVehicleId } = get();
        return vehicles.find((v) => v.id === activeVehicleId);
      },

      updateKm: (vehicleId, newKm) => {
        get().updateVehicle(vehicleId, { currentKm: newKm });
      },

      getAverageFuelConsumption: (_vehicleId) => {
        // Calculo simplificado - en una version completa se usarian los registros de repostaje
        return null;
      },

      getUpcomingAlerts: (vehicleId) => {
        const vehicle = get().vehicles.find((v) => v.id === vehicleId);
        if (!vehicle) return [];

        const alerts: VehicleAlert[] = [];
        const today = new Date();

        if (vehicle.insuranceRenewal) {
          const renewalDate = parseISO(vehicle.insuranceRenewal);
          const daysRemaining = Math.ceil(
            (renewalDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
          );
          if (daysRemaining <= 30) {
            alerts.push({
              type: 'seguro',
              label: 'Renovacion seguro',
              daysRemaining,
              isUrgent: daysRemaining <= 7,
            });
          }
        }

        if (vehicle.itv) {
          const itvDate = parseISO(vehicle.itv);
          const daysRemaining = Math.ceil(
            (itvDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
          );
          if (daysRemaining <= 60) {
            alerts.push({
              type: 'itv',
              label: 'ITV',
              daysRemaining,
              isUrgent: daysRemaining <= 14,
            });
          }
        }

        if (vehicle.nextServiceKm && vehicle.currentKm) {
          const kmRemaining = vehicle.nextServiceKm - vehicle.currentKm;
          if (kmRemaining <= 2000) {
            alerts.push({
              type: 'revision_km',
              label: 'Revision por kilometraje',
              kmRemaining,
              isUrgent: kmRemaining <= 500,
            });
          }
        }

        return alerts;
      },
    }),
    {
      name: 'vehicles-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

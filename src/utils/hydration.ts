/** Cualquier store de zustand con el middleware `persist`. */
interface PersistedStore {
  persist: {
    hasHydrated: () => boolean;
    onFinishHydration: (fn: () => void) => () => void;
  };
}

/**
 * Se resuelve cuando el store ha cargado sus datos de AsyncStorage. La
 * rehidratacion es asincrona: leer el estado antes devuelve los valores por
 * defecto (store vacio, ajustes por defecto...), no los guardados.
 */
export function whenHydrated(store: PersistedStore): Promise<void> {
  return new Promise((resolve) => {
    if (store.persist.hasHydrated()) {
      resolve();
      return;
    }
    const unsub = store.persist.onFinishHydration(() => {
      unsub();
      resolve();
    });
  });
}

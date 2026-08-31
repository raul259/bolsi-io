import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeFirestore, getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: 'AIzaSyBs8BRYirZ4f3DvmURqH7gkXEOC-KbqaJw',
  authDomain: 'bolsi-io.firebaseapp.com',
  projectId: 'bolsi-io',
  storageBucket: 'bolsi-io.firebasestorage.app',
  messagingSenderId: '670304690527',
  appId: '1:670304690527:web:02cbec28916272712b16ea',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let db: ReturnType<typeof getFirestore>;
try {
  // experimentalForceLongPolling (forzado) se ha visto colgando conexiones
  // sin fallar ni responder en este dispositivo. experimentalAutoDetectLongPolling
  // deja que el SDK decida el transporte y solo cae a long-polling si de
  // verdad hace falta, evitando forzar un modo que puede quedarse colgado.
  db = initializeFirestore(
    app,
    Platform.OS !== 'web' ? { experimentalAutoDetectLongPolling: true } : {}
  );
} catch {
  db = getFirestore(app);
}

export { db };

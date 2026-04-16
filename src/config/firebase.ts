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

// initializeFirestore needs experimentalForceLongPolling on React Native (WebChannel doesn't work).
// Use try/catch so re-evaluations (Expo Fast Refresh) fall back to getFirestore safely.
let db: ReturnType<typeof getFirestore>;
try {
  db = initializeFirestore(app, Platform.OS !== 'web' ? { experimentalForceLongPolling: true } : {});
} catch {
  db = getFirestore(app);
}

export { db };

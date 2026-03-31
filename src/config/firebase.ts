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

const wasAlreadyInitialized = getApps().length > 0;
const app = wasAlreadyInitialized ? getApp() : initializeApp(firebaseConfig);

// experimentalForceLongPolling is needed for React Native but breaks on web browsers
export const db = wasAlreadyInitialized
  ? getFirestore(app)
  : initializeFirestore(app, Platform.OS !== 'web' ? { experimentalForceLongPolling: true } : {});

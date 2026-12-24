// Android and iOS build: keeps the user signed in between app launches.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

import { firebaseConfig } from './firebase-config';

// getReactNativePersistence exists in the React Native bundle of firebase/auth,
// but is missing from its default TypeScript types.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getReactNativePersistence } = require('firebase/auth') as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
};

const isNew = getApps().length === 0;
export const app = isNew ? initializeApp(firebaseConfig) : getApp();

export const auth: Auth = isNew
  ? initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })
  : getAuth(app);

export const db = getFirestore(app);

// Simulator test only (this branch): made-up data on the same machine, never the real project.
if (isNew && process.env.EXPO_PUBLIC_USE_EMULATORS === '1') {
  if (!firebaseConfig.projectId?.startsWith('demo-')) throw new Error('Test build needs a demo project');
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, 'localhost', 8080);
}

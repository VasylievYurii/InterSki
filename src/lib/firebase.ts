// Web build. The native build uses firebase.native.ts (persistent auth via AsyncStorage).
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

import { firebaseConfig } from './firebase-config';

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Local demo data (store screenshots, see scripts/screenshots): only on localhost, only when asked.
if (
  process.env.EXPO_PUBLIC_USE_EMULATORS === '1' &&
  typeof location !== 'undefined' &&
  location.hostname === 'localhost'
) {
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, 'localhost', 8080);
}

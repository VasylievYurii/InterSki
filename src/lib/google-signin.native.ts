// Android and iOS: native Google Sign-In (needs a development or store build; Expo Go lacks the module).
// Same rules as the web version in google-signin.ts: Google only signs in to accounts staff created.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { FirebaseError } from 'firebase/app';
import { getAdditionalUserInfo, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';

import { auth } from './firebase';
import type { GoogleSignInResult } from './google-signin';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export const googleSignInAvailable = !inExpoGo && !!WEB_CLIENT_ID;

type Module = typeof import('@react-native-google-signin/google-signin');
let mod: Module | null = null;

/** Loaded lazily so Expo Go, which lacks the native module, never touches it. */
function load(): Module {
  if (!mod) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('@react-native-google-signin/google-signin') as Module;
    mod.GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
  }
  return mod;
}

export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  if (!googleSignInAvailable) return { ok: false, reason: 'failed' };
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = load();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Forget the last Google account so the picker always shows (shared reception phones).
    await GoogleSignin.signOut().catch(() => {});
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return { ok: false, reason: 'cancelled' };
    const idToken = response.data.idToken;
    if (!idToken) return { ok: false, reason: 'failed' };

    const result = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    if (getAdditionalUserInfo(result)?.isNewUser) {
      const email = result.user.email ?? undefined;
      await result.user.delete().catch(() => auth.signOut());
      return { ok: false, reason: 'noAccount', email };
    }
    return { ok: true };
  } catch (e) {
    if (isErrorWithCode(e) && e.code === statusCodes.IN_PROGRESS) return { ok: false, reason: 'cancelled' };
    const code = e instanceof FirebaseError ? e.code : '';
    if (code === 'auth/account-exists-with-different-credential') return { ok: false, reason: 'passwordAccount' };
    return { ok: false, reason: 'failed' };
  }
}

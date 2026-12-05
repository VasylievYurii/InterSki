// Android and iOS: Google sign-in needs the native Google Sign-In SDK and a dev build.
// Until that is set up, the phone app offers email and password only.
import type { GoogleSignInResult } from './google-signin';

export const googleSignInAvailable = false;

export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  return { ok: false, reason: 'failed' };
}

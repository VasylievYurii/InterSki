// Web build. Android and iOS use google-signin.native.ts (native Google Sign-In in a dev or store build).
import { FirebaseError } from 'firebase/app';
import { getAdditionalUserInfo, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

import { auth } from './firebase';

export const googleSignInAvailable = true;

export type GoogleSignInResult =
  | { ok: true }
  | { ok: false; reason: 'cancelled' | 'noAccount' | 'passwordAccount' | 'popupBlocked' | 'failed'; email?: string };

/**
 * Accounts are created by staff (Team tab), so Google is only a way to sign in to
 * an existing one. For a Gmail address Firebase attaches Google to the account
 * staff created (same uid, so users/{uid} still matches).
 * If Google creates a brand-new user instead, there is no InterSki account for
 * that email: delete it again, otherwise staff could no longer create one with it.
 */
export async function signInWithGoogle(): Promise<GoogleSignInResult> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(auth, provider);
    if (getAdditionalUserInfo(result)?.isNewUser) {
      const email = result.user.email ?? undefined;
      await result.user.delete().catch(() => auth.signOut());
      return { ok: false, reason: 'noAccount', email };
    }
    return { ok: true };
  } catch (e) {
    const code = e instanceof FirebaseError ? e.code : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { ok: false, reason: 'cancelled' };
    }
    if (code === 'auth/popup-blocked') return { ok: false, reason: 'popupBlocked' };
    if (code === 'auth/account-exists-with-different-credential') return { ok: false, reason: 'passwordAccount' };
    return { ok: false, reason: 'failed' };
  }
}

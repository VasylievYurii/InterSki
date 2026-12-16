import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { savePresence } from './api';
import { auth, db } from './firebase';
import { isFirebaseConfigured } from './firebase-config';
import { unregisterPush } from './notifications';
import { isStaffRole, type UserProfile } from './types';

type AuthState = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: User | null;
  /** users/{uid}. null when signed in but the profile is missing or inactive. */
  profile: UserProfile | null;
};

type AuthValue = AuthState & {
  isStaff: boolean;
  isInstructor: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => ({
    status: isFirebaseConfigured ? 'loading' : 'signedOut',
    user: null,
    profile: null,
  }));

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let unsubProfile: (() => void) | undefined;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubProfile?.();
      if (!user) {
        setState({ status: 'signedOut', user: null, profile: null });
        return;
      }
      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          const profile = snap.exists() ? ({ id: snap.id, ...snap.data() } as UserProfile) : null;
          setState({ status: 'signedIn', user, profile: profile?.active ? profile : null });
        },
        () => setState({ status: 'signedIn', user, profile: null }),
      );
    });
    return () => {
      unsubProfile?.();
      unsubAuth();
    };
  }, []);

  const value: AuthValue = {
    ...state,
    isStaff: isStaffRole(state.profile?.role),
    isInstructor: state.profile?.role === 'instructor',
    signOut: async () => {
      // Mark offline and stop this phone's notifications while still signed in; afterwards
      // the rules would reject the writes. Without a connection they never finish: don't wait.
      if (state.user && state.profile) {
        await Promise.race([
          Promise.allSettled([savePresence(state.user.uid, false), unregisterPush()]),
          new Promise((done) => setTimeout(done, 4000)),
        ]);
      }
      await signOut(auth);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

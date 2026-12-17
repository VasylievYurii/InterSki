// "A new version is out" checks, for the banner in the root layout.
//
// Web: every GitHub Pages deploy writes dist/version.json with the commit it was built
// from, and bakes the same commit into the bundle (EXPO_PUBLIC_BUILD_ID). When the two
// differ, the open page is out of date and a reload fixes it.
//
// Android / iOS: JavaScript changes arrive by themselves (ota.native.ts). A change in native
// code needs a new build: Firestore settings/app holds the newest released version and where to
// get it. Set it by hand in the console after a release, e.g.
//   { version: "1.1.0", androidUrl: "https://…", iosUrl: "https://…" }
// and bump "version" in app.json for that build. Older builds then show the banner.
import Constants from 'expo-constants';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { db } from '@/lib/firebase';
import { useOtaReady } from '@/lib/ota';

/** Firestore: settings/app */
export type AppRelease = { version?: string; androidUrl?: string; iosUrl?: string };

export type AvailableUpdate =
  { kind: 'web' } | { kind: 'ota' } | { kind: 'native'; version: string; url: string | null };

const WEB_CHECK_MS = 10 * 60 * 1000;

/** -1, 0 or 1, comparing "1.2.10"-style versions part by part. */
export function compareVersions(a: string, b: string) {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}

export const currentVersion = () => Constants.expoConfig?.version ?? '0.0.0';

/** The update this app is missing, or null. `signedIn`: settings/app needs a signed-in reader. */
export function useAvailableUpdate(signedIn: boolean): AvailableUpdate | null {
  const web = useWebUpdate();
  const native = useNativeUpdate(signedIn);
  const ota = useOtaReady();
  if (Platform.OS === 'web') return web;
  return native ?? (ota ? { kind: 'ota' } : null);
}

function useWebUpdate(): AvailableUpdate | null {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    const built = process.env.EXPO_PUBLIC_BUILD_ID;
    // Only the deployed site has a build id; local dev servers skip the check.
    if (Platform.OS !== 'web' || !built || typeof window === 'undefined') return;
    const base = (Constants.expoConfig?.experiments?.baseUrl ?? '').replace(/\/$/, '');
    const check = async () => {
      try {
        const res = await fetch(`${base}/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const { build } = (await res.json()) as { build?: string };
        if (build && build !== built) setStale(true);
      } catch {
        // Offline or blocked: try again on the next tick.
      }
    };
    check();
    const timer = setInterval(check, WEB_CHECK_MS);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return stale ? { kind: 'web' } : null;
}

function useNativeUpdate(signedIn: boolean): AvailableUpdate | null {
  const [release, setRelease] = useState<AppRelease | null>(null);
  useEffect(() => {
    if (__DEV__ || Platform.OS === 'web' || !signedIn) return;
    const unsub = onSnapshot(
      doc(db, 'settings', 'app'),
      (snap) => setRelease((snap.data() as AppRelease | undefined) ?? null),
      () => setRelease(null),
    );
    return unsub;
  }, [signedIn]);

  // The development build runs whatever code is on the dev server: nothing to update.
  if (__DEV__ || Platform.OS === 'web' || !release?.version) return null;
  if (compareVersions(currentVersion(), release.version) >= 0) return null;
  const url = (Platform.OS === 'ios' ? release.iosUrl : release.androidUrl) || null;
  return { kind: 'native', version: release.version, url };
}

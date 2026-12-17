// Phones update themselves (EAS Update): new JavaScript is downloaded in the background and
// runs after a restart. The system already checks on every cold start; this adds a check when
// the app comes back on screen, and restarts by itself only when nobody is in the middle of
// something: right after opening the app, or after a long time away. Otherwise the banner
// offers a restart, and the next cold start applies the update anyway.
// Changes in native code still need a new build (settings/app in app-update.ts).
import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { notificationJustPressed } from './notifications';

/** Away this long = nobody is still filling in a form. */
const AWAY_MS = 30 * 60 * 1000;
const CHECK_EVERY_MS = 10 * 60 * 1000;
/** How long after opening the app a restart still feels like part of opening it. */
const OPENING_MS = 6000;

const enabled = Updates.isEnabled && !__DEV__;
const startedAt = Date.now();
let openedAt = 0;
let checkedAt = startedAt;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function download() {
  if (Date.now() - checkedAt < CHECK_EVERY_MS) return;
  checkedAt = Date.now();
  try {
    if ((await Updates.checkForUpdateAsync()).isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    // Offline: try again the next time the app is opened.
  }
}

async function restartIfJustOpened() {
  // A pressed notification (its "Call" button above all) must be handled first.
  await wait(800);
  if (Date.now() - openedAt > OPENING_MS) return;
  if (AppState.currentState !== 'active' || notificationJustPressed()) return;
  await restartIntoUpdate();
}

export async function restartIntoUpdate() {
  try {
    await Updates.reloadAsync();
  } catch (e) {
    // The downloaded update still starts with the next cold start.
    console.warn('restart into update', e);
  }
}

/** True once a newer version is downloaded and waits for a restart. Use it in one place. */
export function useOtaReady() {
  const { isUpdatePending, restartCount } = Updates.useUpdates();

  useEffect(() => {
    if (!enabled) return;
    // Never twice in a row: a start that is itself a restart doesn't count as opening the app.
    if (restartCount === 0 && !openedAt) openedAt = startedAt;
  }, [restartCount]);

  useEffect(() => {
    if (enabled && isUpdatePending) void restartIfJustOpened();
  }, [isUpdatePending]);

  useEffect(() => {
    if (!enabled) return;
    let leftAt = 0;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt = Date.now();
      if (state !== 'active') return;
      if (leftAt && Date.now() - leftAt >= AWAY_MS) {
        openedAt = Date.now();
        if (isUpdatePending) void restartIfJustOpened();
      }
      leftAt = 0;
      void download();
    });
    return () => sub.remove();
  }, [isUpdatePending]);

  return enabled && isUpdatePending;
}

/** When the running code was published, or null when it isn't known. */
export const runningCodeDate = (): Date | null => (enabled ? Updates.createdAt : null);

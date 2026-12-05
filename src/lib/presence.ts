import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { Translate } from '@/i18n';

import { savePresence } from './api';
import { fmtTime } from './time';
import type { UserProfile } from './types';

/**
 * Presence without an extra service: while the app is in the foreground it marks
 * users/{uid} online and refreshes lastSeenAt every HEARTBEAT_MS; when it goes to
 * the background (or the user signs out) it marks them offline.
 * If the app is killed or the phone loses signal, no "offline" write happens, so
 * a user also counts as offline once lastSeenAt is older than STALE_MS.
 * Cost: one write per user every 2 minutes, well inside the free Firestore quota.
 */
const HEARTBEAT_MS = 2 * 60_000;
const STALE_MS = HEARTBEAT_MS + 60_000;

export function usePresenceHeartbeat(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const beat = (online: boolean) => savePresence(userId, online).catch(() => {});

    const start = () => {
      beat(true);
      timer ??= setInterval(() => beat(true), HEARTBEAT_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
      beat(false);
    };

    if (AppState.currentState !== 'background') start();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') start();
      else if (s === 'background') stop();
    });
    return () => {
      sub.remove();
      if (timer) clearInterval(timer);
    };
  }, [userId]);
}

export type Presence = { online: true } | { online: false; lastSeen: number | null };

export function presenceOf(u: UserProfile, now: number): Presence {
  const lastSeen = u.lastSeenAt?.toMillis?.() ?? null;
  if (u.online && lastSeen !== null && now - lastSeen < STALE_MS) return { online: true };
  return { online: false, lastSeen };
}

export function describePresence(p: Presence, now: number, t: Translate, locale: string) {
  if (p.online) return t('presence_online');
  if (p.lastSeen === null) return t('presence_never');
  const mins = Math.floor((now - p.lastSeen) / 60_000);
  if (mins < 1) return t('presence_justNow');
  if (mins < 60) return t('presence_minutes', { n: mins });
  const seen = new Date(p.lastSeen);
  const time = fmtTime(seen.getHours() * 60 + seen.getMinutes());
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  if (p.lastSeen >= startOfToday.getTime()) return t('presence_today', { time });
  if (p.lastSeen >= startOfToday.getTime() - 86_400_000) return t('presence_yesterday', { time });
  const date = seen.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  return t('presence_date', { date: `${date}, ${time}` });
}

/** Current time that re-renders every `ms`, for "seen 5 min ago" labels. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

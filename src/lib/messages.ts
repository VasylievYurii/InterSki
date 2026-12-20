import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useSyncExternalStore } from 'react';

import { useInstructorLessons, useScheduleRequestsOf } from './hooks';
import { lessonEvents, sentToInstructor } from './lesson-events';
import { addDays, fromISODate, LAST_DAY, todayISO } from './time';
import { scheduleEvents } from './work-schedule';

/** The longest period Messages shows; older messages never count as unread. */
export const MESSAGE_DAYS = 30;

/**
 * What staff told an instructor since `from`, newest first. Built from the history of the
 * lessons they can read, so a lesson given to someone else takes its messages with it.
 */
export function useMyMessages(
  instructorId: string | undefined,
  from = addDays(todayISO(), 1 - MESSAGE_DAYS),
) {
  const lessons = useInstructorLessons(instructorId, from, LAST_DAY);
  const requests = useScheduleRequestsOf(instructorId);
  // No staff list: instructors can't read other profiles; names are stored in the history.
  const events = useMemo(() => {
    const since = fromISODate(from).getTime();
    return [
      ...lessonEvents(lessons.data, [], since).filter(sentToInstructor),
      ...scheduleEvents(requests.data, since).filter((e) => e.byStaff),
    ].sort((a, b) => b.at - a.at);
  }, [lessons.data, requests.data, from]);
  return {
    events,
    /** The lessons the messages come from: every one dated `from` or later. */
    lessons: lessons.data,
    loading: lessons.loading || requests.loading,
    error: lessons.error ?? requests.error,
  };
}

// ---------- Read or not ----------

/**
 * Time of the newest message the user has seen, kept on this phone for each account.
 * null = never opened here. Message times are compared with each other, not with the
 * phone's clock, which may be wrong.
 */
const seen = new Map<string, number | null>();
const listeners = new Set<() => void>();
const storageKey = (userId: string) => `messagesSeen:${userId}`;
const emit = () => listeners.forEach((l) => l());

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** undefined while it is being read from the phone. */
export function useMessagesSeen(userId: string | undefined) {
  const value = useSyncExternalStore(
    subscribe,
    () => (userId ? seen.get(userId) : undefined),
    () => undefined,
  );
  useEffect(() => {
    if (!userId || seen.has(userId)) return;
    AsyncStorage.getItem(storageKey(userId))
      .catch(() => null)
      .then((stored) => {
        if (seen.has(userId)) return;
        seen.set(userId, Number(stored) || null);
        emit();
      });
  }, [userId]);
  return value;
}

/** Everything up to `at` is read. Never goes back. */
export function markMessagesSeen(userId: string, at: number) {
  if ((seen.get(userId) ?? 0) >= at) return;
  seen.set(userId, at);
  emit();
  // If it can't be saved, the messages are only marked as new once more.
  AsyncStorage.setItem(storageKey(userId), String(at)).catch(() => {});
}

/** How many messages came since Messages was last open, for the badge on the bell. */
export function useUnreadCount(
  userId: string | undefined,
  {
    events,
    loading,
    error,
  }: Pick<ReturnType<typeof useMyMessages>, 'events' | 'loading' | 'error'>,
) {
  const since = useMessagesSeen(userId);
  const newest = events[0]?.at;
  useEffect(() => {
    // First time on this phone: start from here instead of calling a month of messages new.
    if (userId && since === null && !loading && !error)
      markMessagesSeen(userId, newest ?? Date.now());
  }, [userId, since, loading, error, newest]);
  return since == null ? 0 : events.filter((e) => e.at > since).length;
}

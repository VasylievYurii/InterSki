import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  type DocumentData,
  type Query,
} from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';

import { db } from './firebase';
import { fromISODate } from './time';
import {
  DEFAULT_SCHEDULE,
  type Client,
  type Lesson,
  type ScheduleSettings,
  type UserProfile,
} from './types';

type Live<T> = { data: T[]; loading: boolean; error: string | null };

/** Live Firestore query. Pass null to skip (e.g. while a parameter is unknown). */
const NONE: never[] = [];

function useLiveQuery<T>(q: Query<DocumentData> | null, key: string): Live<T> {
  // Results are tagged with the query key, so switching queries shows "loading"
  // until the new snapshot arrives instead of the previous query's data.
  const [state, setState] = useState<{ key: string; data: T[]; error: string | null } | null>(null);
  useEffect(() => {
    if (!q) return;
    return onSnapshot(
      q,
      (snap) =>
        setState({
          key,
          data: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T),
          error: null,
        }),
      (err) => setState({ key, data: [], error: err.message }),
    );
    // `key` describes the query; Query objects are new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!q) return { data: NONE, loading: false, error: null };
  if (state?.key !== key) return { data: NONE, loading: true, error: null };
  return { data: state.data, loading: false, error: state.error };
}

const byStart = (a: Lesson, b: Lesson) => a.date.localeCompare(b.date) || a.startMin - b.startMin;

/** Staff: every lesson on one day. */
export function useLessonsOnDate(date: string) {
  const q = query(collection(db, 'lessons'), where('date', '==', date));
  const live = useLiveQuery<Lesson>(q, `day:${date}`);
  return { ...live, data: useMemo(() => [...live.data].sort(byStart), [live.data]) };
}

/** Staff: one lesson, live (edit screen). `undefined` while loading, `null` if it doesn't exist. */
export function useLesson(id: string | undefined) {
  const [state, setState] = useState<{
    id: string;
    lesson: Lesson | null;
    error: string | null;
  } | null>(null);
  useEffect(() => {
    if (!id) return;
    return onSnapshot(
      doc(db, 'lessons', id),
      (snap) =>
        setState({
          id,
          lesson: snap.exists() ? ({ id: snap.id, ...snap.data() } as Lesson) : null,
          error: null,
        }),
      (err) => setState({ id, lesson: null, error: err.message }),
    );
  }, [id]);
  if (!id || state?.id !== id) return { lesson: undefined, error: null };
  return { lesson: state.lesson, error: state.error };
}

/** Staff: one client, live. `undefined` while loading, `null` if it doesn't exist. */
export function useClient(id: string | undefined) {
  const [state, setState] = useState<{
    id: string;
    client: Client | null;
    error: string | null;
  } | null>(null);
  useEffect(() => {
    if (!id) return;
    return onSnapshot(
      doc(db, 'clients', id),
      (snap) =>
        setState({
          id,
          client: snap.exists() ? ({ id: snap.id, ...snap.data() } as Client) : null,
          error: null,
        }),
      (err) => setState({ id, client: null, error: err.message }),
    );
  }, [id]);
  if (!id || state?.id !== id) return { client: undefined, error: null };
  return { client: state.client, error: state.error };
}

/** Staff: every lesson of one client, newest first. */
export function useClientLessons(clientId: string | undefined) {
  const q = clientId ? query(collection(db, 'lessons'), where('clientId', '==', clientId)) : null;
  const live = useLiveQuery<Lesson>(q, `client:${clientId}`);
  return { ...live, data: useMemo(() => [...live.data].sort(byStart).reverse(), [live.data]) };
}

/** Staff: lessons in a date range (stats). */
export function useLessonsBetween(from: string, to: string) {
  const q = query(collection(db, 'lessons'), where('date', '>=', from), where('date', '<=', to));
  const live = useLiveQuery<Lesson>(q, `range:${from}:${to}`);
  return { ...live, data: useMemo(() => [...live.data].sort(byStart), [live.data]) };
}

/**
 * Staff: lessons whose history may have entries since the start of `from` (Requests →
 * History). Two queries, merged: lessons on that day or later, and earlier lessons staff
 * changed since then.
 */
export function useLessonsTouchedSince(from: string) {
  const lessons = collection(db, 'lessons');
  const a = useLiveQuery<Lesson>(query(lessons, where('date', '>=', from)), `from:${from}`);
  const b = useLiveQuery<Lesson>(
    query(lessons, where('updatedAt', '>=', fromISODate(from))),
    `updated:${from}`,
  );
  const data = useMemo(
    () => [...new Map([...a.data, ...b.data].map((l) => [l.id, l])).values()],
    [a.data, b.data],
  );
  return { data, loading: a.loading || b.loading, error: a.error ?? b.error };
}

/** Staff: every lesson booked together as one series. */
export function useSeriesLessons(seriesId: string | undefined) {
  const q = seriesId ? query(collection(db, 'lessons'), where('seriesId', '==', seriesId)) : null;
  const live = useLiveQuery<Lesson>(q, `series:${seriesId}`);
  return { ...live, data: useMemo(() => [...live.data].sort(byStart), [live.data]) };
}

/** Staff: instructor reservations waiting for confirmation. */
export function usePendingLessons() {
  const q = query(collection(db, 'lessons'), where('status', '==', 'pending'));
  const live = useLiveQuery<Lesson>(q, 'pending');
  return { ...live, data: useMemo(() => [...live.data].sort(byStart), [live.data]) };
}

/** Staff: lessons where an instructor asked to change hours or group size. */
export function useChangeRequests() {
  const q = query(collection(db, 'lessons'), where('changeRequest', '!=', null));
  const live = useLiveQuery<Lesson>(q, 'changeRequests');
  return { ...live, data: useMemo(() => [...live.data].sort(byStart), [live.data]) };
}

/**
 * One instructor's lessons: an instructor's own schedule, or staff looking at an
 * instructor. Two queries, merged: lessons they lead (`instructorId ==`, which also
 * covers lessons booked before `instructorIds` existed) and lessons they share
 * (`instructorIds array-contains`). firestore.rules reject any instructor query
 * without one of these filters.
 */
export function useInstructorLessons(instructorId: string | undefined, from: string, to: string) {
  const range = [where('date', '>=', from), where('date', '<=', to)] as const;
  const lead = instructorId
    ? query(collection(db, 'lessons'), where('instructorId', '==', instructorId), ...range)
    : null;
  const shared = instructorId
    ? query(
        collection(db, 'lessons'),
        where('instructorIds', 'array-contains', instructorId),
        ...range,
      )
    : null;
  const a = useLiveQuery<Lesson>(lead, `mine:${instructorId}:${from}:${to}`);
  const b = useLiveQuery<Lesson>(shared, `shared:${instructorId}:${from}:${to}`);
  const data = useMemo(() => {
    const byId = new Map<string, Lesson>();
    for (const l of [...a.data, ...b.data]) byId.set(l.id, l);
    return [...byId.values()].sort(byStart);
  }, [a.data, b.data]);
  return { data, loading: a.loading || b.loading, error: a.error ?? b.error };
}

export function useStaff() {
  const live = useLiveQuery<UserProfile>(collection(db, 'users'), 'users');
  const sorted = useMemo(
    () => [...live.data].sort((a, b) => a.firstName.localeCompare(b.firstName)),
    [live.data],
  );
  const instructors = useMemo(() => sorted.filter((u) => u.role === 'instructor'), [sorted]);
  return { ...live, data: sorted, instructors };
}

export function useClients() {
  const live = useLiveQuery<Client>(collection(db, 'clients'), 'clients');
  return {
    ...live,
    data: useMemo(
      () => [...live.data].sort((a, b) => a.lastName.localeCompare(b.lastName)),
      [live.data],
    ),
  };
}

export function useScheduleSettings(): ScheduleSettings {
  const [settings, setSettings] = useState(DEFAULT_SCHEDULE);
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'settings', 'schedule'),
        (snap) =>
          setSettings({ ...DEFAULT_SCHEDULE, ...(snap.data() as Partial<ScheduleSettings>) }),
        () => setSettings(DEFAULT_SCHEDULE),
      ),
    [],
  );
  return settings;
}

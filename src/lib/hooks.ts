import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  type DocumentData,
  type Query,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { db } from './firebase';
import { fromISODate } from './time';
import {
  DEFAULT_SCHEDULE,
  fullName,
  type Client,
  type Lesson,
  type ScheduleSettings,
  type UserProfile,
} from './types';
import {
  monthOf,
  workOn,
  worksAt,
  type MonthSchedule,
  type ScheduleRequest,
} from './work-schedule';

type Live<T> = {
  data: T[];
  loading: boolean;
  error: string | null;
  /** With `confirm`: the server hasn't answered yet, so something may be missing from `data`. */
  partial: boolean;
};

/** Live Firestore query. Pass null to skip (e.g. while a parameter is unknown). */
const NONE: never[] = [];

/**
 * `confirm`: also tell when the server has answered. The first result can come from the
 * documents already in memory (for `users`, just the signed-in person), so a screen must not
 * say "not found" on it.
 */
function useLiveQuery<T>(q: Query<DocumentData> | null, key: string, confirm = false): Live<T> {
  // Results are tagged with the query key, so switching queries shows "loading"
  // until the new snapshot arrives instead of the previous query's data.
  const [state, setState] = useState<{
    key: string;
    data: T[];
    error: string | null;
    partial: boolean;
  } | null>(null);
  useEffect(() => {
    if (!q) return;
    return onSnapshot(
      q,
      { includeMetadataChanges: confirm },
      (snap) =>
        setState({
          key,
          partial: confirm && snap.metadata.fromCache,
          data: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T),
          error: null,
        }),
      (err) => setState({ key, data: [], error: err.message, partial: false }),
    );
    // `key` describes the query; Query objects are new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!q) return { data: NONE, loading: false, error: null, partial: false };
  if (state?.key !== key) return { data: NONE, loading: true, error: null, partial: true };
  return { data: state.data, loading: false, error: state.error, partial: state.partial };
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
  const live = useLiveQuery<Lesson>(q, `client:${clientId}`, true);
  return { ...live, data: useMemo(() => [...live.data].sort(byStart).reverse(), [live.data]) };
}

/** Staff: lessons in a date range (stats). */
export function useLessonsBetween(from: string, to: string) {
  const q = query(collection(db, 'lessons'), where('date', '>=', from), where('date', '<=', to));
  const live = useLiveQuery<Lesson>(q, `range:${from}:${to}`);
  return { ...live, data: useMemo(() => [...live.data].sort(byStart), [live.data]) };
}

/** Staff: every lesson from `from` on (which other days a client has with the instructor). */
export function useLessonsFrom(from: string) {
  return useLiveQuery<Lesson>(
    query(collection(db, 'lessons'), where('date', '>=', from)),
    `from:${from}`,
  );
}

/**
 * Staff: lessons whose history may have entries since the start of `from` (Requests →
 * History). Two queries, merged: lessons on that day or later, and earlier lessons staff
 * changed since then.
 */
export function useLessonsTouchedSince(from: string) {
  const lessons = collection(db, 'lessons');
  const a = useLessonsFrom(from);
  const b = useLiveQuery<Lesson>(
    query(lessons, where('updatedAt', '>=', fromISODate(from))),
    `updated:${from}`,
  );
  const data = useMemo(
    () => [...new Map([...a.data, ...b.data].map((l) => [l.id, l])).values()],
    [a.data, b.data],
  );
  const partial = a.partial || b.partial;
  return { data, loading: a.loading || b.loading, error: a.error ?? b.error, partial };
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

/**
 * Staff: lessons where an instructor asked to change hours or group size, or to cancel.
 * Lessons cancelled before cancelling closed the request (api.ts) may still carry one.
 */
export function useChangeRequests() {
  const q = query(collection(db, 'lessons'), where('changeRequest', '!=', null));
  const live = useLiveQuery<Lesson>(q, 'changeRequests');
  return {
    ...live,
    data: useMemo(
      () => live.data.filter((l) => l.status !== 'cancelled').sort(byStart),
      [live.data],
    ),
  };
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
  const a = useLiveQuery<Lesson>(lead, `mine:${instructorId}:${from}:${to}`, true);
  const b = useLiveQuery<Lesson>(shared, `shared:${instructorId}:${from}:${to}`, true);
  const data = useMemo(() => {
    const byId = new Map<string, Lesson>();
    for (const l of [...a.data, ...b.data]) byId.set(l.id, l);
    return [...byId.values()].sort(byStart);
  }, [a.data, b.data]);
  const partial = a.partial || b.partial;
  return { data, loading: a.loading || b.loading, error: a.error ?? b.error, partial };
}

/** `everyone` also has deleted people: for names and pay of past lessons, never to pick from. */
export function useStaff() {
  const live = useLiveQuery<UserProfile>(collection(db, 'users'), 'users', true);
  const everyone = useMemo(
    () => [...live.data].sort((a, b) => a.firstName.localeCompare(b.firstName)),
    [live.data],
  );
  const sorted = useMemo(() => everyone.filter((u) => !u.deleted), [everyone]);
  const instructors = useMemo(() => sorted.filter((u) => u.role === 'instructor'), [sorted]);
  return { ...live, data: sorted, instructors, everyone };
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

/** Staff: the others in a client's group (see Client.groupId). */
export function useLinkedClients({ id, groupId }: Pick<Client, 'id' | 'groupId'>) {
  const q = groupId ? query(collection(db, 'clients'), where('groupId', '==', groupId)) : null;
  const live = useLiveQuery<Client>(q, `group:${groupId ?? ''}`);
  return {
    ...live,
    data: useMemo(
      () =>
        live.data.filter((c) => c.id !== id).sort((a, b) => fullName(a).localeCompare(fullName(b))),
      [live.data, id],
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

/** One instructor's work days in a month (YYYY-MM). `undefined` while loading, `null` if not picked. */
export function useMonthSchedule(instructorId: string | undefined, month: string) {
  const key = `${instructorId}:${month}`;
  const [state, setState] = useState<{
    key: string;
    schedule: MonthSchedule | null;
    error: string | null;
  } | null>(null);
  useEffect(() => {
    if (!instructorId) return;
    const k = `${instructorId}:${month}`;
    return onSnapshot(
      doc(db, 'schedules', month, 'instructors', instructorId),
      (snap) =>
        setState({
          key: k,
          schedule: snap.exists() ? ({ id: snap.id, ...snap.data() } as MonthSchedule) : null,
          error: null,
        }),
      (err) => setState({ key: k, schedule: null, error: err.message }),
    );
  }, [instructorId, month]);
  if (state?.key !== key) return { schedule: undefined, error: null };
  return { schedule: state.schedule, error: state.error };
}

/**
 * Staff: every instructor's work days between two dates, which may touch two months at most.
 * `works` is true for an instructor who hasn't picked their days yet (`isSet` is false then).
 */
export function useWorkSchedules(from: string, to: string) {
  const first = monthOf(from);
  const last = monthOf(to);
  const a = useLiveQuery<MonthSchedule>(
    query(collection(db, 'schedules', first, 'instructors')),
    `schedules:${first}`,
  );
  const b = useLiveQuery<MonthSchedule>(
    last === first ? null : query(collection(db, 'schedules', last, 'instructors')),
    `schedules:${last}`,
  );
  const byKey = useMemo(
    () => new Map([...a.data, ...b.data].map((s) => [`${s.id}:${s.month}`, s])),
    [a.data, b.data],
  );
  const on = useCallback(
    (id: string, date: string) => workOn(byKey.get(`${id}:${monthOf(date)}`), date),
    [byKey],
  );
  const works = useCallback(
    (id: string, date: string, startMin: number, durationMin: number) =>
      worksAt(on(id, date), startMin, durationMin),
    [on],
  );
  return { workOn: on, works, loading: a.loading || b.loading, error: a.error ?? b.error };
}

const newestFirst = (a: ScheduleRequest, b: ScheduleRequest) =>
  (b.createdAt?.toMillis?.() ?? Infinity) - (a.createdAt?.toMillis?.() ?? Infinity);

/** One instructor's schedule requests, newest first. */
export function useScheduleRequestsOf(instructorId: string | undefined) {
  const q = instructorId
    ? query(collection(db, 'scheduleRequests'), where('instructorId', '==', instructorId))
    : null;
  const live = useLiveQuery<ScheduleRequest>(q, `scheduleRequests:${instructorId}`);
  return { ...live, data: useMemo(() => [...live.data].sort(newestFirst), [live.data]) };
}

/** Staff: schedule changes waiting for an answer. */
export function usePendingScheduleRequests() {
  const q = query(collection(db, 'scheduleRequests'), where('status', '==', 'pending'));
  const live = useLiveQuery<ScheduleRequest>(q, 'scheduleRequests:pending');
  return { ...live, data: useMemo(() => [...live.data].sort(newestFirst), [live.data]) };
}

/** Staff: schedule requests made or answered since the start of `from` (Requests → History). */
export function useScheduleRequestsSince(from: string) {
  const col = collection(db, 'scheduleRequests');
  const start = fromISODate(from);
  const a = useLiveQuery<ScheduleRequest>(
    query(col, where('createdAt', '>=', start)),
    `scheduleRequests:created:${from}`,
  );
  const b = useLiveQuery<ScheduleRequest>(
    query(col, where('answeredAt', '>=', start)),
    `scheduleRequests:answered:${from}`,
  );
  const data = useMemo(
    () => [...new Map([...a.data, ...b.data].map((r) => [r.id, r])).values()],
    [a.data, b.data],
  );
  const partial = a.partial || b.partial;
  return { data, loading: a.loading || b.loading, error: a.error ?? b.error, partial };
}

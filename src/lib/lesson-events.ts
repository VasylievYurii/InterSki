import { phoneMatches } from './phone';
import {
  fullName,
  lessonInstructorIds,
  lessonName,
  type Lesson,
  type LessonChange,
  type UserProfile,
} from './types';
import type { ScheduleEvent } from './work-schedule';

/** What an event is about, for the filter chips in Requests → History. */
export const EVENT_KINDS = [
  'reservation',
  'change',
  'cancelAsk',
  'answer',
  'booked',
  'edited',
  'cancelled',
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
/** Schedule requests are listed together with the lessons' events. */
export type KindFilter = EventKind | ScheduleEvent['kind'];

/** Whose name the search looks at. `admin` = staff who made the entry. */
export const SEARCH_SCOPES = ['all', 'client', 'instructor', 'admin'] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];

/** One history entry of one lesson. */
export type LessonEvent = {
  key: string;
  at: number;
  kind: EventKind;
  entry: LessonChange;
  /** An answer to, or withdrawal of, a request to cancel (not to change) the lesson. */
  aboutCancel: boolean;
  /** Name of who did it; '' when unknown. */
  byName: string;
  byStaff: boolean;
  /** A request that staff hasn't answered yet. */
  open: boolean;
  lesson: Lesson;
  /** Booked as a series: how many of its lessons this one event stands for. */
  seriesCount?: number;
};

/** A lesson's history. Lessons booked before it existed: what their top-level fields know. */
export function lessonEntries(l: Lesson): LessonChange[] {
  if (l.history?.length) return l.history;
  return [
    {
      at: l.createdAt ?? null,
      by: l.createdBy,
      byName: l.createdByName ?? '',
      action: 'created',
    },
    ...(l.updatedBy
      ? [
          {
            at: l.updatedAt ?? null,
            by: l.updatedBy,
            byName: l.updatedByName ?? '',
            action: 'edited' as const,
          },
        ]
      : []),
  ];
}

/** Whether the request that entry `i` answers or withdraws asked to cancel the lesson. */
export const aboutCancel = (entries: LessonChange[], i: number) =>
  entries
    .slice(0, i)
    .findLast((e) => e.action === 'changeRequested' || e.action === 'cancelRequested')?.action ===
  'cancelRequested';

function kindOf(l: Lesson, entries: LessonChange[], i: number): EventKind {
  switch (entries[i].action) {
    case 'created':
      return l.source === 'instructor' ? 'reservation' : 'booked';
    case 'changeRequested':
      return 'change';
    case 'cancelRequested':
      return 'cancelAsk';
    case 'changeWithdrawn':
      // Listed with the request it takes back.
      return aboutCancel(entries, i) ? 'cancelAsk' : 'change';
    case 'edited':
      return 'edited';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'answer';
  }
}

/**
 * Requests made before the history kept their text: the open request still has it, and a
 * cancelled lesson keeps the reason of the request that was approved.
 */
function withDetails(l: Lesson, entries: LessonChange[], i: number): LessonChange {
  const e = entries[i];
  if (e.reason || e.to) return e;
  if (e.action !== 'changeRequested' && e.action !== 'cancelRequested') return e;
  const isLast = !entries
    .slice(i + 1)
    .some((x) => x.action === 'changeRequested' || x.action === 'cancelRequested');
  if (!isLast) return e;
  const ask = l.changeRequest;
  if (e.action === 'cancelRequested') {
    const reason = ask?.reason ?? l.cancelReason;
    const note = ask?.note ?? l.cancelNote;
    return { ...e, ...(reason ? { reason } : {}), ...(note ? { note } : {}) };
  }
  if (!ask) return e;
  return {
    ...e,
    from: { durationMin: l.durationMin, participants: l.participants },
    to: { durationMin: ask.durationMin, participants: ask.participants },
  };
}

/** Whether entry `i` is a request still waiting for staff. */
function isOpen(l: Lesson, entries: LessonChange[], i: number) {
  const asks = (e: LessonChange) =>
    e.action === 'changeRequested' || e.action === 'cancelRequested';
  if (entries[i].action === 'created') return l.source === 'instructor' && l.status === 'pending';
  return !!l.changeRequest && asks(entries[i]) && !entries.slice(i + 1).some(asks);
}

/** Everything that happened to `lessons` since `since` (ms), newest first. */
export function lessonEvents(lessons: Lesson[], staff: UserProfile[], since: number) {
  const out: LessonEvent[] = [];
  const series = new Map<string, LessonEvent>();
  for (const l of lessons) {
    const entries = lessonEntries(l);
    entries.forEach((e, i) => {
      const at = e.at?.toMillis?.();
      if (at == null || at < since) return;
      const user = staff.find((u) => u.id === e.by);
      const event: LessonEvent = {
        key: `${l.id}:${i}`,
        at,
        kind: kindOf(l, entries, i),
        entry: withDetails(l, entries, i),
        aboutCancel: aboutCancel(entries, i),
        byName: e.byName || (user ? fullName(user) : ''),
        byStaff: user ? user.role === 'admin' : !lessonInstructorIds(l).includes(e.by),
        open: isOpen(l, entries, i),
        lesson: l,
      };
      // A series is booked in one go: one event, shown on its first day.
      if (e.action === 'created' && l.seriesId) {
        const seen = series.get(l.seriesId);
        if (seen) {
          seen.seriesCount = (seen.seriesCount ?? 1) + 1;
          if (l.date < seen.lesson.date) seen.lesson = l;
          return;
        }
        series.set(l.seriesId, event);
      }
      out.push(event);
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

/**
 * Entries an instructor is told about: made by staff, and for an edit only when it moved the
 * lesson or changed who teaches it (the same cases the push function sends, functions/).
 */
export const sentToInstructor = (e: LessonEvent) =>
  e.byStaff &&
  (e.kind !== 'edited' ||
    !e.entry.fields ||
    e.entry.fields.some((f) => ['date', 'time', 'duration', 'instructor'].includes(f)));

/** Lower case, without accents: "stefan" finds "Ștefan". */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function eventMatches(e: LessonEvent, search: string, scope: SearchScope) {
  const q = fold(search.trim());
  if (!q) return true;
  const has = (s: string) => fold(s).includes(q);
  const client = () => has(lessonName(e.lesson)) || phoneMatches(e.lesson.clientPhone, q);
  const instructor = () => has(e.lesson.instructorName) || (!e.byStaff && has(e.byName));
  const admin = () => e.byStaff && has(e.byName);
  if (scope === 'client') return client();
  if (scope === 'instructor') return instructor();
  if (scope === 'admin') return admin();
  return client() || instructor() || admin();
}

export function scheduleEventMatches(e: ScheduleEvent, search: string, scope: SearchScope) {
  const q = fold(search.trim());
  if (!q) return true;
  const instructor = fold(e.request.instructorName).includes(q);
  const admin = e.byStaff && fold(e.byName).includes(q);
  if (scope === 'client') return false;
  if (scope === 'instructor') return instructor;
  if (scope === 'admin') return admin;
  return instructor || admin;
}

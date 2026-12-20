import type { Translate } from '@/i18n';

import { addDays, fmtTime, fromISODate } from './time';

/** Part of a day, minutes from midnight. */
export type HoursRange = { from: number; to: number };
/** When an instructor works on one day: the whole school day, not at all, or these hours. */
export type DayWork = 'all' | 'off' | HoursRange[];
export type WorkDays = Record<string, DayWork>;

type Stamp = { toMillis: () => number } | null;

/**
 * Firestore: schedules/{YYYY-MM}/instructors/{uid}. The days an instructor picked for a month.
 * They save it once without asking anyone; after that only staff can write it, by approving a
 * ScheduleRequest or editing the days themselves (firestore.rules). No document = not picked yet.
 */
export type MonthSchedule = {
  id: string;
  month: string;
  instructorName: string;
  /** First day it covers: the day it was saved on, or the 1st. Earlier days are unknown. */
  since: string;
  /** Date → hours. A day that is not here is a day off. */
  days: WorkDays;
};

/** Why an instructor asks to change their schedule (labels: work_reason_<reason>). */
export const SCHEDULE_REASONS = ['ill', 'dayOff', 'family', 'travel', 'moreWork', 'other'] as const;
export type ScheduleReason = (typeof SCHEDULE_REASONS)[number];

/**
 * Firestore: scheduleRequests/{id}. Never deleted, so it is also the history. Staff's own edits
 * are kept here too, already answered, with the status 'byStaff'.
 */
export type ScheduleRequest = {
  id: string;
  instructorId: string;
  instructorName: string;
  /** YYYY-MM: one request stays within one month. */
  month: string;
  changes: WorkDays;
  /** The same days as they were when asked. Empty when staff filled in a month not picked yet. */
  before: WorkDays;
  /** Missing when staff made the change. */
  reason?: ScheduleReason;
  /** Free text; required when the reason is 'other'. */
  note?: string;
  status: 'pending' | 'approved' | 'declined' | 'withdrawn' | 'byStaff';
  createdAt: Stamp;
  /** Who approved, declined or withdrew it. */
  answeredBy?: string;
  answeredByName?: string;
  answeredAt?: Stamp;
};

export const monthOf = (date: string) => date.slice(0, 7);

/** null = the instructor hasn't said. */
export function workOn(s: MonthSchedule | null | undefined, date: string): DayWork | null {
  if (!s || monthOf(date) !== s.month || date < s.since) return null;
  return s.days[date] ?? 'off';
}

/** Whether the whole of this time is inside the working hours. An unknown day counts as yes. */
export function worksAt(work: DayWork | null, startMin: number, durationMin: number) {
  if (work === null || work === 'all') return true;
  if (work === 'off') return false;
  return work.some((r) => r.from <= startMin && startMin + durationMin <= r.to);
}

/** Picked hour slots → what is stored. Neighbouring hours join into one range. */
export function workFromSlots(picked: number[], slots: number[], slotMin: number): DayWork {
  const on = slots.filter((s) => picked.includes(s));
  if (!on.length) return 'off';
  if (on.length === slots.length) return 'all';
  const out: HoursRange[] = [];
  for (const s of on) {
    const last = out[out.length - 1];
    if (last?.to === s) last.to = s + slotMin;
    else out.push({ from: s, to: s + slotMin });
  }
  return out;
}

export const sameWork = (a: DayWork | null, b: DayWork | null) => workKey(a) === workKey(b);
/** Field order in Firestore maps isn't kept, so compare by value. */
const workKey = (w: DayWork | null) =>
  Array.isArray(w) ? w.map((r) => `${r.from}-${r.to}`).join() : String(w);

export const workText = (w: DayWork, t: Translate) =>
  Array.isArray(w)
    ? w.map((r) => `${fmtTime(r.from)}–${fmtTime(r.to)}`).join(', ')
    : t(w === 'all' ? 'work_all' : 'work_off');

/** Consecutive days with the same change, as one line. */
export function groupChanges(r: Pick<ScheduleRequest, 'changes' | 'before'>) {
  const out: { from: string; to: string; work: DayWork; before: DayWork | null }[] = [];
  for (const date of Object.keys(r.changes).sort()) {
    const work = r.changes[date];
    const before = r.before[date] ?? null;
    const last = out[out.length - 1];
    if (
      last &&
      addDays(last.to, 1) === date &&
      sameWork(last.work, work) &&
      sameWork(last.before, before)
    )
      last.to = date;
    else out.push({ from: date, to: date, work, before });
  }
  return out;
}

/** "Thu, 17 Dec" or "Thu, 17 Dec – Sat, 19 Dec" */
export function fmtDays(from: string, to: string, locale: string) {
  const one = (d: string) =>
    fromISODate(d).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  return from === to ? one(from) : `${one(from)} – ${one(to)}`;
}

/** One thing that happened to a schedule request, for Requests → History and Messages. */
export type ScheduleEvent = {
  key: string;
  at: number;
  kind: 'schedule';
  action: 'asked' | 'approved' | 'declined' | 'withdrawn' | 'byStaff';
  byName: string;
  byStaff: boolean;
  /** A request that staff hasn't answered yet. */
  open: boolean;
  request: ScheduleRequest;
};

export function scheduleEvents(requests: ScheduleRequest[], since: number): ScheduleEvent[] {
  return requests
    .flatMap((r): ScheduleEvent[] => {
      const asked = r.createdAt?.toMillis?.();
      const answered = r.answeredAt?.toMillis?.();
      return [
        ...(asked == null || r.status === 'byStaff'
          ? []
          : [
              {
                key: `${r.id}:asked`,
                at: asked,
                kind: 'schedule' as const,
                action: 'asked' as const,
                byName: r.instructorName,
                byStaff: false,
                open: r.status === 'pending',
                request: r,
              },
            ]),
        ...(answered == null || r.status === 'pending'
          ? []
          : [
              {
                key: `${r.id}:${r.status}`,
                at: answered,
                kind: 'schedule' as const,
                action: r.status,
                byName: r.answeredByName ?? '',
                byStaff: r.status !== 'withdrawn',
                open: false,
                request: r,
              },
            ]),
      ];
    })
    .filter((e) => e.at >= since);
}

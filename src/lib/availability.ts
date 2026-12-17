import { addDays, overlaps } from './time';
import { lessonInstructorIds, type Lesson, type ScheduleSettings, type UserProfile } from './types';

/** Lessons that occupy an instructor's time (pending reservations count too). */
const blocking = (l: Lesson) => l.status !== 'cancelled';

export function slotStarts(s: ScheduleSettings) {
  const out: number[] = [];
  for (let t = s.dayStartMin; t + s.slotMin <= s.dayEndMin; t += s.slotMin) out.push(t);
  return out;
}

export function isInstructorFree(
  instructorId: string,
  lessons: Lesson[],
  startMin: number,
  durationMin: number,
  ignoreLessonId?: string,
) {
  return !lessons.some(
    (l) =>
      l.id !== ignoreLessonId &&
      blocking(l) &&
      lessonInstructorIds(l).includes(instructorId) &&
      overlaps(l.startMin, l.durationMin, startMin, durationMin),
  );
}

/** Other lessons of the same instructors that this lesson would run into at `durationMin`. */
export function lessonConflicts(lesson: Lesson, lessons: Lesson[], durationMin: number) {
  const ids = lessonInstructorIds(lesson);
  return lessons.filter(
    (l) =>
      l.id !== lesson.id &&
      l.date === lesson.date &&
      blocking(l) &&
      lessonInstructorIds(l).some((id) => ids.includes(id)) &&
      overlaps(l.startMin, l.durationMin, lesson.startMin, durationMin),
  );
}

/** Whether the instructor's work schedule covers this time (hooks.ts useWorkSchedules). */
export type Works = (id: string, date: string, startMin: number, durationMin: number) => boolean;

export function freeInstructors(
  instructors: UserProfile[],
  lessons: Lesson[],
  date: string,
  startMin: number,
  durationMin: number,
  works: Works,
) {
  return instructors.filter(
    (i) =>
      i.active &&
      works(i.id, date, startMin, durationMin) &&
      isInstructorFree(i.id, lessons, startMin, durationMin),
  );
}

/** For the reception grid: how many instructors are free at each slot of the day. */
export function dayAvailability(
  settings: ScheduleSettings,
  instructors: UserProfile[],
  lessons: Lesson[],
  date: string,
  works: Works,
) {
  return slotStarts(settings).map((startMin) => ({
    startMin,
    free: freeInstructors(instructors, lessons, date, startMin, settings.slotMin, works),
  }));
}

// ---------- Series: the same time with the same instructor on several days ----------

const NO_LESSONS: Lesson[] = [];

export function lessonsByDate(lessons: Lesson[]) {
  const out = new Map<string, Lesson[]>();
  for (const l of lessons) out.set(l.date, [...(out.get(l.date) ?? []), l]);
  return out;
}

/** What decides who is free on a day: lessons by date, and work schedules. */
export type DayData = { lessons: Map<string, Lesson[]>; works: Works };

const freeOn = (id: string, data: DayData, date: string, startMin: number, durationMin: number) =>
  data.works(id, date, startMin, durationMin) &&
  isInstructorFree(id, data.lessons.get(date) ?? NO_LESSONS, startMin, durationMin);

/** A series day booked at its own time instead of the series' time: date → start minute. */
export type DayTimes = Record<string, number>;

/** Active instructors free at this time (or the day's own time) on every one of `dates`. */
export function freeOnDates(
  instructors: UserProfile[],
  data: DayData,
  dates: string[],
  startMin: number,
  durationMin: number,
  dayTimes: DayTimes = {},
) {
  return instructors.filter(
    (i) =>
      i.active && dates.every((d) => freeOn(i.id, data, d, dayTimes[d] ?? startMin, durationMin)),
  );
}

/** Same days, another time. */
export type TimeOption = { startMin: number; instructors: UserProfile[] };
/** Same time, other days: every other day, skipping one day, or starting later. */
export type DatesOption = {
  kind: 'everyOther' | 'skip' | 'later';
  /** The skipped day ('skip') or the new first day ('later'). */
  day?: string;
  dates: string[];
  instructors: UserProfile[];
};
/**
 * An instructor free on all days but one. `dates` swaps that day for the next free one
 * (`replacement`); `shift` is the nearest hour they are free on that day itself.
 */
export type AlmostOption = {
  instructor: UserProfile;
  busyDate: string;
  busyLesson: Lesson | null;
  replacement: string | null;
  dates: string[];
  shift: number | null;
};

/**
 * What reception can offer when nobody is free at the chosen time on all chosen days.
 * `data` must hold the lessons of every day up to `lastDate`.
 */
export function seriesSuggestions({
  settings,
  instructors,
  data,
  dates,
  startMin,
  durationMin,
  lastDate,
  dayTimes = {},
}: {
  settings: ScheduleSettings;
  instructors: UserProfile[];
  data: DayData;
  dates: string[];
  startMin: number;
  durationMin: number;
  lastDate: string;
  /** Days already moved to their own time; only the "busy on one day" options keep them. */
  dayTimes?: DayTimes;
}) {
  const n = dates.length;
  const timeOf = (d: string) => dayTimes[d] ?? startMin;
  const fits = (s: number) => s + durationMin <= settings.dayEndMin;
  // Other start times, nearest to `around` first.
  const near = (around: number) =>
    slotStarts(settings)
      .filter((s) => s !== around && fits(s))
      .sort((a, b) => Math.abs(a - around) - Math.abs(b - around) || a - b);
  const start = dates[0];
  const days = (from: number, count: number, step = 1) =>
    Array.from({ length: count }, (_, k) => addDays(start, from + k * step));

  // Nearest other start times first, then shown in clock order.
  const times: TimeOption[] = slotStarts(settings)
    .filter((s) => s !== startMin && s + durationMin <= settings.dayEndMin)
    .map((s) => ({
      startMin: s,
      instructors: freeOnDates(instructors, data, dates, s, durationMin),
    }))
    .filter((o) => o.instructors.length > 0)
    .sort(
      (a, b) =>
        Math.abs(a.startMin - startMin) - Math.abs(b.startMin - startMin) ||
        a.startMin - b.startMin,
    )
    .slice(0, 4)
    .sort((a, b) => a.startMin - b.startMin);

  const candidates: Omit<DatesOption, 'instructors'>[] = [];
  if (n > 1) {
    candidates.push({ kind: 'everyOther', dates: days(0, n, 2) });
    for (let k = 1; k < n; k++) {
      candidates.push({
        kind: 'skip',
        day: addDays(start, k),
        dates: days(0, n + 1).filter((_, j) => j !== k),
      });
    }
  }
  for (let s = 1; s <= 3; s++)
    candidates.push({ kind: 'later', day: addDays(start, s), dates: days(s, n) });
  const seen = new Set([dates.join()]);
  const other: DatesOption[] = [];
  for (const c of candidates) {
    const key = c.dates.join();
    if (seen.has(key) || c.dates[c.dates.length - 1] > lastDate) continue;
    seen.add(key);
    const free = freeOnDates(instructors, data, c.dates, startMin, durationMin);
    if (free.length) other.push({ ...c, instructors: free });
  }

  const almost: AlmostOption[] = [];
  if (n > 1) {
    for (const i of instructors) {
      if (!i.active) continue;
      const busy = dates.filter((d) => !freeOn(i.id, data, d, timeOf(d), durationMin));
      if (busy.length !== 1) continue;
      const busyDate = busy[0];
      const busyLesson =
        (data.lessons.get(busyDate) ?? NO_LESSONS).find(
          (l) =>
            blocking(l) &&
            lessonInstructorIds(l).includes(i.id) &&
            overlaps(l.startMin, l.durationMin, timeOf(busyDate), durationMin),
        ) ?? null;
      const shift =
        near(timeOf(busyDate)).find((s) => freeOn(i.id, data, busyDate, s, durationMin)) ?? null;
      let replacement: string | null = null;
      for (let d = addDays(dates[n - 1], 1); d <= lastDate; d = addDays(d, 1)) {
        if (freeOn(i.id, data, d, startMin, durationMin)) {
          replacement = d;
          break;
        }
      }
      const kept = dates.filter((d) => d !== busyDate);
      almost.push({
        instructor: i,
        busyDate,
        busyLesson,
        replacement,
        dates: replacement ? [...kept, replacement] : kept,
        shift,
      });
    }
  }

  return { times, other: other.slice(0, 5), almost };
}

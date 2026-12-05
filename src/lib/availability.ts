import { overlaps } from './time';
import type { Lesson, ScheduleSettings, UserProfile } from './types';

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
      l.instructorId === instructorId &&
      overlaps(l.startMin, l.durationMin, startMin, durationMin),
  );
}

export function freeInstructors(
  instructors: UserProfile[],
  lessons: Lesson[],
  startMin: number,
  durationMin: number,
) {
  return instructors.filter(
    (i) => i.active && isInstructorFree(i.id, lessons, startMin, durationMin),
  );
}

/** For the reception grid: how many instructors are free at each slot of the day. */
export function dayAvailability(
  settings: ScheduleSettings,
  instructors: UserProfile[],
  lessons: Lesson[],
) {
  return slotStarts(settings).map((startMin) => ({
    startMin,
    free: freeInstructors(instructors, lessons, startMin, settings.slotMin),
  }));
}

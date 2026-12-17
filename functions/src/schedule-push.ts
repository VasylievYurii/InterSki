/**
 * Push notifications about work schedules (scheduleRequests/{id}): every active admin hears
 * that an instructor asks to change their work days, and the instructor hears the answer.
 * Withdrawing a request sends nothing. When staff changes the days themselves (status
 * 'byStaff'), the instructor hears about it.
 */
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';

import { pushToStaff, sendPush, type Lang } from './push';

type DayWork = 'all' | 'off' | { from: number; to: number }[];
export type ScheduleRequest = {
  instructorId: string;
  instructorName: string;
  changes: Record<string, DayWork>;
  reason?: string;
  note?: string;
  status: 'pending' | 'approved' | 'declined' | 'withdrawn' | 'byStaff';
};

const TEXT = {
  en: {
    asked: '{name} asks to change work days',
    approved: 'Schedule change approved',
    declined: 'Schedule change declined',
    byStaff: 'The school changed your work days',
    all: 'all day',
    off: 'not working',
    more: 'and {n} more',
    reasons: {
      ill: 'Ill or injured',
      dayOff: 'Day off',
      family: 'Family or personal matters',
      travel: "Can't get to the resort",
      moreWork: 'Can work more',
      other: '',
    } as Record<string, string>,
  },
  ro: {
    asked: '{name} cere modificarea zilelor de lucru',
    approved: 'Modificarea programului a fost aprobată',
    declined: 'Modificarea programului a fost respinsă',
    byStaff: 'Școala ți-a modificat zilele de lucru',
    all: 'toată ziua',
    off: 'nu lucrează',
    more: 'și încă {n}',
    reasons: {
      ill: 'Boală sau accidentare',
      dayOff: 'Zi liberă',
      family: 'Motive familiale sau personale',
      travel: 'Nu poate ajunge în stațiune',
      moreWork: 'Poate lucra mai mult',
      other: '',
    } as Record<string, string>,
  },
};

const time = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const nextDay = (d: string) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const short = (d: string) => d.split('-').reverse().slice(0, 2).join('.');

/** "17.12–19.12: not working; 21.12: 09:00–12:00" (at most three parts). */
function daysText(changes: ScheduleRequest['changes'], lang: Lang) {
  const tx = TEXT[lang];
  const groups: { from: string; to: string; text: string }[] = [];
  for (const d of Object.keys(changes).sort()) {
    const w = changes[d];
    const text = Array.isArray(w)
      ? w.map((r) => `${time(r.from)}–${time(r.to)}`).join(', ')
      : tx[w];
    const last = groups[groups.length - 1];
    if (last && last.text === text && nextDay(last.to) === d) last.to = d;
    else groups.push({ from: d, to: d, text });
  }
  const parts = groups
    .slice(0, 3)
    .map(
      (g) => `${g.from === g.to ? short(g.from) : `${short(g.from)}–${short(g.to)}`}: ${g.text}`,
    );
  if (groups.length > 3) parts.push(tx.more.replace('{n}', String(groups.length - 3)));
  return parts.join('; ');
}

export function askedText(r: ScheduleRequest, lang: Lang) {
  const tx = TEXT[lang];
  const why = [tx.reasons[r.reason ?? ''], r.note].filter(Boolean).join(': ');
  return {
    title: tx.asked.replace('{name}', r.instructorName),
    body: [daysText(r.changes, lang), why].filter(Boolean).join(' · '),
  };
}

export function answerText(r: ScheduleRequest, lang: Lang) {
  return {
    title: TEXT[lang][r.status === 'approved' ? 'approved' : 'declined'],
    body: daysText(r.changes, lang),
    date: Object.keys(r.changes).sort()[0],
  };
}

export function editedText(r: ScheduleRequest, lang: Lang) {
  return {
    title: TEXT[lang].byStaff,
    body: [daysText(r.changes, lang), r.note].filter(Boolean).join(' · '),
    date: Object.keys(r.changes).sort()[0],
  };
}

const options = { document: 'scheduleRequests/{id}', region: 'europe-west1' };

export const notifyStaffOfScheduleRequest = onDocumentCreated(options, async (event) => {
  const r = event.data?.data() as ScheduleRequest | undefined;
  if (r?.status !== 'pending') return;
  await pushToStaff(r.instructorId, (lang) => askedText(r, lang));
});

export const notifyScheduleEditedByStaff = onDocumentCreated(options, async (event) => {
  const r = event.data?.data() as ScheduleRequest | undefined;
  if (r?.status !== 'byStaff') return;
  await sendPush(r.instructorId, (lang) => editedText(r, lang));
});

export const notifyScheduleAnswer = onDocumentUpdated(options, async (event) => {
  const before = event.data?.before.data() as ScheduleRequest | undefined;
  const after = event.data?.after.data() as ScheduleRequest | undefined;
  if (before?.status !== 'pending' || !after) return;
  if (after.status !== 'approved' && after.status !== 'declined') return;
  await sendPush(after.instructorId, (lang) => answerText(after, lang));
});

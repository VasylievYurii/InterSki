/**
 * Push notifications for staff about lessons: an instructor reserved a time for themselves,
 * or asks to change or cancel a lesson. Each waits for an answer in the app's Requests tab.
 * Withdrawing sends nothing. The instructor hears the answer from notifyInstructor (index.ts).
 */
import { onDocumentWritten } from 'firebase-functions/v2/firestore';

import { lessonName } from './lesson-name';
import { pushToStaff, type Lang } from './push';

type Size = { durationMin: number; participants: number };
export type RequestedLesson = Size & {
  date: string;
  startMin: number;
  instructorId: string | null;
  instructorName?: string;
  clientName: string;
  /** The client booked for someone else: who comes (src/lib/types.ts). */
  guest?: { name: string } | null;
  status: 'pending' | 'confirmed' | 'cancelled';
  source: 'admin' | 'instructor';
  changeRequest?:
    | (Size & {
        kind?: 'change' | 'cancel';
        reason?: string;
        note?: string;
        by: string;
        byName?: string;
        at?: { toMillis(): number };
      })
    | null;
};
type Kind = 'reserved' | 'change' | 'cancel';

const TEXT = {
  en: {
    reserved: '{name} reserved a time, please confirm',
    change: '{name} asks to change a lesson',
    cancel: '{name} asks to cancel a lesson',
    instructor: 'An instructor',
    onePerson: '1 person',
    people: '{n} people',
    reasons: {
      clientCancelled: 'Client cancelled',
      clientNoShow: "Client didn't show up",
      clientIll: 'Client is ill or injured',
      weather: 'Bad weather',
      liftsClosed: 'Lifts or slopes closed',
      instructorIll: 'Instructor is ill or injured',
      other: '',
    } as Record<string, string>,
  },
  ro: {
    reserved: '{name} a rezervat o oră, confirmă',
    change: '{name} cere modificarea unei lecții',
    cancel: '{name} cere anularea unei lecții',
    instructor: 'Un instructor',
    onePerson: '1 persoană',
    people: '{n} persoane',
    reasons: {
      clientCancelled: 'Clientul a anulat',
      clientNoShow: 'Clientul nu a venit',
      clientIll: 'Clientul e bolnav sau accidentat',
      weather: 'Vreme rea',
      liftsClosed: 'Teleschi sau pârtii închise',
      instructorIll: 'Instructorul e bolnav sau accidentat',
      other: '',
    } as Record<string, string>,
  },
};

const time = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const when = (l: RequestedLesson) =>
  `${l.date.split('-').reverse().slice(0, 2).join('.')} ${time(l.startMin)}–${time(l.startMin + l.durationMin)}`;

/** What the instructor has just asked for, if this write is a new request. */
export function newRequest(
  before: RequestedLesson | undefined,
  after: RequestedLesson | undefined,
): Kind | null {
  if (!after) return null;
  if (!before) return after.status === 'pending' && after.source === 'instructor' ? 'reserved' : null;
  const ask = after.changeRequest;
  // Staff editing the lesson meanwhile leaves the request as it was: not a new one.
  if (!ask || ask.at?.toMillis() === before.changeRequest?.at?.toMillis()) return null;
  return ask.kind === 'cancel' ? 'cancel' : 'change';
}

export function requestText(kind: Kind, l: RequestedLesson, lang: Lang) {
  const tx = TEXT[lang];
  const ask = l.changeRequest;
  const size = (s: Size) =>
    `${s.durationMin / 60} h, ${s.participants === 1 ? tx.onePerson : tx.people.replace('{n}', String(s.participants))}`;
  const details =
    kind === 'change' && ask
      ? `${size(l)} → ${size(ask)}`
      : kind === 'cancel' && ask
        ? [tx.reasons[ask.reason ?? ''], ask.note].filter(Boolean).join(': ')
        : '';
  const name = (kind === 'reserved' ? l.instructorName : ask?.byName) || tx.instructor;
  return {
    title: tx[kind].replace('{name}', name),
    body: [lessonName(l), when(l), details].filter(Boolean).join(' · '),
  };
}

export const notifyStaffOfLessonRequest = onDocumentWritten(
  { document: 'lessons/{id}', region: 'europe-west1' },
  async (event) => {
    const before = event.data?.before.data() as RequestedLesson | undefined;
    const after = event.data?.after.data() as RequestedLesson | undefined;
    const kind = newRequest(before, after);
    const asker = after?.changeRequest?.by ?? after?.instructorId;
    if (!kind || !after || !asker) return;
    await pushToStaff(asker, (lang) => requestText(kind, after, lang));
  },
);

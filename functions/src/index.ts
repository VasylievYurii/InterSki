/**
 * Push notifications for instructors.
 * Fires on every write to lessons/{id} and tells the instructor when:
 *   - reception assigns them a lesson (new, or reassigned to them); a series booked
 *     at once sends one push for all its lessons,
 *   - their pending reservation is confirmed or declined,
 *   - a confirmed lesson of theirs is moved or cancelled,
 *   - their request to change a lesson's hours or group size is approved or declined.
 * Sends through the Expo Push Service using tokens saved in users/{uid}.pushTokens.
 * Requires the Firebase Blaze (pay-as-you-go) plan.
 */
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';

initializeApp();

export { syncSheet, syncSheetForInstructor } from './sheet-sync';
// Keep functions next to the Firestore database. Change if the database is elsewhere.
setGlobalOptions({ region: 'europe-west1' });

type Lesson = {
  date: string;
  startMin: number;
  durationMin: number;
  instructorId: string | null;
  /** Everyone teaching, lead first; missing on older lessons (then just instructorId). */
  instructorIds?: string[];
  clientName: string;
  participants: number;
  status: 'pending' | 'confirmed' | 'cancelled';
  source: 'admin' | 'instructor';
  changeRequest?: { kind?: 'change' | 'cancel'; by?: string } | null;
  history?: { action: string }[];
  seriesIndex?: number;
  seriesCount?: number;
};

const time = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const when = (l: Lesson) => `${l.date.split('-').reverse().slice(0, 2).join('.')} ${time(l.startMin)}–${time(l.startMin + l.durationMin)}`;

// Instructors pick the app language in Settings (users/{uid}.language); pushes follow it.
type Lang = 'en' | 'ro';
type Kind =
  | 'assigned'
  | 'assignedSeries'
  | 'removed'
  | 'confirmed'
  | 'declined'
  | 'cancelled'
  | 'moved'
  | 'changeApproved'
  | 'changeDeclined'
  | 'cancelDeclined';

const TEXT: Record<Lang, Record<Kind, string> & { client: string; people: string }> = {
  en: {
    assigned: 'New student',
    assignedSeries: 'New student: {n} lessons',
    removed: 'Lesson taken off your schedule',
    confirmed: 'Reservation confirmed',
    declined: 'Reservation declined',
    cancelled: 'Lesson cancelled',
    moved: 'Lesson moved',
    changeApproved: 'Change approved',
    changeDeclined: 'Change declined',
    cancelDeclined: 'Cancellation declined, the lesson stays',
    client: 'client',
    people: 'people',
  },
  ro: {
    assigned: 'Elev nou',
    assignedSeries: 'Elev nou: {n} lecții',
    removed: 'Lecție scoasă din programul tău',
    confirmed: 'Rezervare confirmată',
    declined: 'Rezervare respinsă',
    cancelled: 'Lecție anulată',
    moved: 'Lecție mutată',
    changeApproved: 'Modificare aprobată',
    changeDeclined: 'Modificare respinsă',
    cancelDeclined: 'Anulare respinsă, lecția rămâne',
    client: 'client',
    people: 'pers.',
  },
};

type Message = { instructorId: string; kind: Kind; lesson: Lesson; withClient: boolean };

function render(m: Message, lang: Lang) {
  const tx = TEXT[lang];
  const l = m.lesson;
  const who = (l.clientName || tx.client) + (l.participants > 1 ? ` (${l.participants} ${tx.people})` : '');
  return { title: tx[m.kind].replace('{n}', String(l.seriesCount ?? 1)), body: m.withClient ? `${who} · ${when(l)}` : when(l), date: l.date };
}

const teachers = (l: Lesson | undefined) =>
  !l ? [] : l.instructorIds?.length ? l.instructorIds : l.instructorId ? [l.instructorId] : [];

function messagesFor(before: Lesson | undefined, after: Lesson | undefined): Message[] {
  const out: Message[] = [];
  const push = (instructorId: string, kind: Kind, lesson: Lesson, withClient = true) =>
    out.push({ instructorId, kind, lesson, withClient });
  const was = teachers(before);
  const now = teachers(after);

  // Assigned to someone new (created by reception, or an instructor added).
  // A new series: only its first lesson announces the whole series.
  if (after?.status === 'confirmed') {
    const series = !before && (after.seriesCount ?? 1) > 1;
    for (const id of now.filter((x) => !was.includes(x))) {
      if (!series) push(id, 'assigned', after);
      else if (after.seriesIndex === 1) push(id, 'assignedSeries', after);
    }
  }
  // Taken away from an instructor.
  if (before?.status === 'confirmed') {
    for (const id of was.filter((x) => !now.includes(x))) push(id, 'removed', before);
  }
  if (!before || !after) return out;
  // Instructors who stay on the lesson hear about what happened to it.
  const stayed = now.filter((x) => was.includes(x));
  if (!stayed.length) return out;

  // Staff answered the instructor's change request (withdrawing it themselves sends nothing).
  // Only whoever asked hears the answer.
  if (before.changeRequest && !after.changeRequest) {
    const last = after.history?.[after.history.length - 1]?.action;
    const asker = before.changeRequest.by ?? after.instructorId;
    if (last === 'changeApproved' || last === 'changeDeclined') {
      const kind = last === 'changeDeclined' && before.changeRequest.kind === 'cancel' ? 'cancelDeclined' : last;
      if (asker && stayed.includes(asker)) push(asker, kind, after);
      return out;
    }
    // An approved cancel request falls through to the confirmed → cancelled push below.
  }

  for (const id of stayed) {
    if (before.status === 'pending' && after.status === 'confirmed') {
      push(id, 'confirmed', after, false);
    } else if (before.status === 'pending' && after.status === 'cancelled') {
      push(id, 'declined', after, false);
    } else if (before.status === 'confirmed' && after.status === 'cancelled') {
      push(id, 'cancelled', after);
    } else if (
      after.status === 'confirmed' &&
      (before.date !== after.date || before.startMin !== after.startMin || before.durationMin !== after.durationMin)
    ) {
      push(id, 'moved', after);
    }
  }
  return out;
}

export const notifyInstructor = onDocumentWritten('lessons/{lessonId}', async (event) => {
  const before = event.data?.before.data() as Lesson | undefined;
  const after = event.data?.after.data() as Lesson | undefined;
  const messages = messagesFor(before, after);
  if (!messages.length) return;

  const db = getFirestore();
  for (const m of messages) {
    const userRef = db.collection('users').doc(m.instructorId);
    const user = (await userRef.get()).data();
    const tokens: string[] = user?.pushTokens ?? [];
    if (!tokens.length) continue;
    const lang: Lang = user?.language === 'en' ? 'en' : 'ro';
    const text = render(m, lang);

    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(
        tokens.map((to) => ({
          to,
          title: text.title,
          body: text.body,
          sound: 'default',
          priority: 'high',
          channelId: 'lessons',
          data: { date: text.date, lessonId: event.params.lessonId },
        })),
      ),
    });
    const json = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };

    // Forget tokens of uninstalled apps.
    const dead = (json.data ?? [])
      .map((r, i) => (r.details?.error === 'DeviceNotRegistered' ? tokens[i] : null))
      .filter((t): t is string => !!t);
    if (dead.length) await userRef.update({ pushTokens: FieldValue.arrayRemove(...dead) });
  }
});

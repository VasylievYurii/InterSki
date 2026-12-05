/**
 * Push notifications for instructors.
 * Fires on every write to lessons/{id} and tells the instructor when:
 *   - reception assigns them a lesson (new, or reassigned to them),
 *   - their pending reservation is confirmed or declined,
 *   - a confirmed lesson of theirs is moved or cancelled.
 * Sends through the Expo Push Service using tokens saved in users/{uid}.pushTokens.
 * Requires the Firebase Blaze (pay-as-you-go) plan.
 */
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';

initializeApp();
// Keep functions next to the Firestore database. Change if the database is elsewhere.
setGlobalOptions({ region: 'europe-west1' });

type Lesson = {
  date: string;
  startMin: number;
  durationMin: number;
  instructorId: string | null;
  clientName: string;
  participants: number;
  status: 'pending' | 'confirmed' | 'cancelled';
  source: 'admin' | 'instructor';
};

const time = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const when = (l: Lesson) => `${l.date.split('-').reverse().slice(0, 2).join('.')} ${time(l.startMin)}–${time(l.startMin + l.durationMin)}`;
const who = (l: Lesson) => (l.clientName || 'клієнт') + (l.participants > 1 ? ` (${l.participants} ос.)` : '');

type Message = { instructorId: string; title: string; body: string; date: string };

function messagesFor(before: Lesson | undefined, after: Lesson | undefined): Message[] {
  const out: Message[] = [];

  // Assigned to someone new (created by reception, or instructor changed).
  if (after?.instructorId && after.status === 'confirmed' && before?.instructorId !== after.instructorId) {
    out.push({ instructorId: after.instructorId, title: 'Новий учень', body: `${who(after)} · ${when(after)}`, date: after.date });
  }
  // Taken away from the previous instructor.
  if (before?.instructorId && before.status === 'confirmed' && before.instructorId !== after?.instructorId) {
    out.push({ instructorId: before.instructorId, title: 'Заняття знято', body: `${who(before)} · ${when(before)}`, date: before.date });
  }
  if (!before || !after || !after.instructorId || before.instructorId !== after.instructorId) return out;

  if (before.status === 'pending' && after.status === 'confirmed') {
    out.push({ instructorId: after.instructorId, title: 'Резерв підтверджено', body: when(after), date: after.date });
  } else if (before.status === 'pending' && after.status === 'cancelled') {
    out.push({ instructorId: after.instructorId, title: 'Резерв відхилено', body: when(after), date: after.date });
  } else if (before.status === 'confirmed' && after.status === 'cancelled') {
    out.push({ instructorId: after.instructorId, title: 'Заняття скасовано', body: `${who(after)} · ${when(after)}`, date: after.date });
  } else if (
    after.status === 'confirmed' &&
    (before.date !== after.date || before.startMin !== after.startMin || before.durationMin !== after.durationMin)
  ) {
    out.push({ instructorId: after.instructorId, title: 'Заняття перенесено', body: `${who(after)} · ${when(after)}`, date: after.date });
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
    const tokens: string[] = (await userRef.get()).data()?.pushTokens ?? [];
    if (!tokens.length) continue;

    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(
        tokens.map((to) => ({
          to,
          title: m.title,
          body: m.body,
          sound: 'default',
          priority: 'high',
          channelId: 'lessons',
          data: { date: m.date, lessonId: event.params.lessonId },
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

/** Sending to a user's phones through the Expo Push Service. */
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';

// Everyone picks the app language in Settings (users/{uid}.language); pushes follow it.
export type Lang = 'en' | 'ro';

/** `date`: the day the app opens when the instructor taps the notification. */
export type PushText = { title: string; body: string; date?: string };

/** Adds a "Call" button that rings data.instructorId. The app registers it under this id. */
const CALL_CATEGORY = 'call_instructor';

/** Sends to every phone of one user. Someone without the app (no tokens) is skipped. */
export async function sendPush(
  userId: string,
  render: (lang: Lang) => PushText,
  data: Record<string, string> = {},
  categoryId?: string,
) {
  const userRef = getFirestore().collection('users').doc(userId);
  const user = (await userRef.get()).data();
  const tokens: string[] = user?.pushTokens ?? [];
  if (!tokens.length) return;
  const text = render(user?.language === 'en' ? 'en' : 'ro');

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
        ...(categoryId ? { categoryId } : {}),
        data: { ...(text.date ? { date: text.date } : {}), ...data },
      })),
    ),
  });
  const json = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };

  for (const r of json.data ?? []) {
    if (r.status === 'error' && r.details?.error !== 'DeviceNotRegistered') {
      logger.error('push refused', userId, r.details?.error);
    }
  }

  // Forget tokens of uninstalled apps.
  const dead = (json.data ?? [])
    .map((r, i) => (r.details?.error === 'DeviceNotRegistered' ? tokens[i] : null))
    .filter((t): t is string => !!t);
  if (dead.length) await userRef.update({ pushTokens: FieldValue.arrayRemove(...dead) });
}

/**
 * Tells every active admin what an instructor asks for. They get a "Call" button when the
 * instructor has a number; the number itself stays out of the push, the app looks it up.
 */
export async function pushToStaff(instructorId: string, render: (lang: Lang) => PushText) {
  const users = getFirestore().collection('users');
  const [admins, instructor] = await Promise.all([
    users.where('role', '==', 'admin').get(),
    users.doc(instructorId).get(),
  ]);
  const canCall = !!(instructor.get('phone') || instructor.get('whatsapp'));
  const sent = await Promise.allSettled(
    admins.docs
      .filter((d) => d.get('active') === true)
      .map((d) => sendPush(d.id, render, { instructorId }, canCall ? CALL_CATEGORY : undefined)),
  );
  for (const s of sent) if (s.status === 'rejected') logger.error('staff push', s.reason);
}

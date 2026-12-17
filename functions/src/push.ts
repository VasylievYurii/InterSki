/**
 * Sending to a user's phones. iPhones go through the Expo Push Service.
 *
 * Android phones get a data-only message straight from Firebase, which the app draws itself.
 * Expo's pushes are drawn by Android when the app isn't open, and then there is no "Call" button,
 * and a tap is lost when Android had removed the app from memory. A phone whose app hasn't saved
 * its Firebase token yet (users/{uid}.fcmPhones), or that Firebase refuses, still goes through Expo.
 */
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { logger } from 'firebase-functions';

// Everyone picks the app language in Settings (users/{uid}.language); pushes follow it.
export type Lang = 'en' | 'ro';

/** `date`: the day the app opens when the instructor taps the notification. */
export type PushText = { title: string; body: string; date?: string };

/** Adds a "Call" button that rings data.instructorId. The app registers it under this id. */
const CALL_CATEGORY = 'call_instructor';

/** An Android phone: its Expo token (also in pushTokens) and its Firebase one. */
export type FcmPhone = { expo: string; fcm: string };

const CHANNEL = 'lessons';

/** The fields expo-notifications reads from a data-only message (NotificationData.kt). */
export function androidData(text: PushText, data: Record<string, string>, categoryId?: string) {
  return {
    title: text.title,
    message: text.body,
    body: JSON.stringify(data),
    channelId: CHANNEL,
    ...(categoryId ? { categoryId } : {}),
  };
}

const DEAD = [
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
];

/** Sends to Android phones; returns the Expo tokens reached and the phones that are gone. */
async function sendToAndroid(phones: FcmPhone[], data: Record<string, string>) {
  const reached = new Set<string>();
  const dead: FcmPhone[] = [];
  if (!phones.length) return { reached, dead };
  try {
    const { responses } = await getMessaging().sendEach(
      phones.map((p) => ({ token: p.fcm, data, android: { priority: 'high' as const } })),
    );
    responses.forEach((r, i) => {
      if (r.success) reached.add(phones[i].expo);
      else if (DEAD.includes(r.error?.code ?? '')) dead.push(phones[i]);
      else logger.error('fcm refused', r.error?.code, r.error?.message);
    });
  } catch (e) {
    logger.error('fcm failed', e);
  }
  return { reached, dead };
}

/** Sends to every phone of one user. Someone without the app (no tokens) is skipped. */
export async function sendPush(
  userId: string,
  render: (lang: Lang) => PushText,
  data: Record<string, string> = {},
  categoryId?: string,
) {
  const userRef = getFirestore().collection('users').doc(userId);
  const user = (await userRef.get()).data();
  const all: string[] = user?.pushTokens ?? [];
  if (!all.length) return;
  const text = render(user?.language === 'en' ? 'en' : 'ro');

  const payload = { ...(text.date ? { date: text.date } : {}), ...data };

  const phones = ((user?.fcmPhones ?? []) as FcmPhone[]).filter((p) => all.includes(p.expo));
  const android = await sendToAndroid(phones, androidData(text, payload, categoryId));
  if (android.dead.length) {
    await userRef.update({ fcmPhones: FieldValue.arrayRemove(...android.dead) });
  }
  const tokens = all.filter((t) => !android.reached.has(t));
  if (!tokens.length) return;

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
        channelId: CHANNEL,
        ...(categoryId ? { categoryId } : {}),
        data: payload,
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

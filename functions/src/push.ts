/** Sending to a user's phones through the Expo Push Service. */
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

// Everyone picks the app language in Settings (users/{uid}.language); pushes follow it.
export type Lang = 'en' | 'ro';

/** `date`: the day the app opens when the instructor taps the notification. */
export type PushText = { title: string; body: string; date?: string };

/** Sends to every phone of one user. Someone without the app (no tokens) is skipped. */
export async function sendPush(
  userId: string,
  render: (lang: Lang) => PushText,
  data: Record<string, string> = {},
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
        data: { ...(text.date ? { date: text.date } : {}), ...data },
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

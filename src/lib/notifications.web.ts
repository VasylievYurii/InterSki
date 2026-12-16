// The website version has no push notifications; instructors use the phone app.
import type { Translate } from '@/i18n';

export async function registerForPush(t: Translate): Promise<{ ok: true } | { ok: false; reason: string }> {
  return { ok: false, reason: t('push_webOnly') };
}

export async function unregisterPush() {}

export async function setUpCallButton(_title: string) {}

export type OpenedNotification = { date?: string; callInstructorId?: string };

export function onNotificationOpened(_onOpen: (n: OpenedNotification) => void) {
  return () => {};
}

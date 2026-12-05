// The website version has no push notifications; instructors use the phone app.
export async function registerForPush(): Promise<{ ok: true } | { ok: false; reason: string }> {
  return { ok: false, reason: 'Сповіщення доступні в мобільному додатку' };
}

export function onNotificationOpened(_onOpen: (date: string | undefined) => void) {
  return () => {};
}

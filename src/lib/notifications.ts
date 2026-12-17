// Android and iOS. The web build uses notifications.web.ts (no push there).
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Translate } from '@/i18n';

import { removePushToken, saveFcmPhone, savePushToken } from './api';
import type { FcmPhone } from './types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CHANNEL = 'lessons';

// Android: our pushes are data-only (functions/src/push.ts). The library draws them while the app
// is in the background, but leaves them to us while it is open. The copy shown here is a local
// notification, so it goes through the handler above and doesn't come back to this listener's `if`.
if (Platform.OS === 'android') {
  Notifications.addNotificationReceivedListener(({ request: { content, trigger } }) => {
    const remote =
      trigger && 'type' in trigger && trigger.type === 'push' && 'remoteMessage' in trigger
        ? trigger.remoteMessage
        : null;
    if (!remote || remote.notification || !content.title) return;
    Notifications.scheduleNotificationAsync({
      content: {
        title: content.title,
        body: content.body,
        data: content.data,
        categoryIdentifier: content.categoryIdentifier ?? undefined,
      },
      trigger: { channelId: CHANNEL },
    }).catch((e) => console.warn('show push', e));
  });
}

/** This device's token, once registered. */
let myToken: string | null = null;
/** The same on Android, with the Firebase token, once saved. */
let myFcmPhone: FcmPhone | null = null;

/**
 * Asks for permission, gets this device's Expo push token and stores it on the
 * user's profile, so the Cloud Function can notify them about new students
 * (instructors) and instructors' requests (staff).
 * Returns a human-readable reason when push is unavailable.
 */
export async function registerForPush(t: Translate): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!Device.isDevice) return { ok: false, reason: t('push_deviceOnly') };

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: t('push_channel'),
      // eslint-disable-next-line import/namespace -- exported via `export *`; tsc resolves it
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      lightColor: '#d7ff00',
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return { ok: false, reason: t('push_allow') };

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return { ok: false, reason: t('push_noProject') };

  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    myToken = data;
    await savePushToken(data);
    if (Platform.OS === 'android') await registerFcm(data);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: String(e) };
  }
}

/** Without it pushes still come, through Expo, only with no "Call" button. */
async function registerFcm(expo: string) {
  try {
    const { data } = await Notifications.getDevicePushTokenAsync();
    const phone = { expo, fcm: String(data) };
    await saveFcmPhone(phone);
    myFcmPhone = phone;
  } catch (e) {
    console.warn('firebase token', e);
  }
}

/** Before signing out: the next user of this phone must not get this one's notifications. */
export async function unregisterPush() {
  if (!myToken) return;
  const token = myToken;
  const phone = myFcmPhone;
  myToken = null;
  myFcmPhone = null;
  await removePushToken(token, phone);
}

/** Same id as CALL_CATEGORY in functions/src/push.ts. */
const CALL_CATEGORY = 'call_instructor';
const CALL_ACTION = 'call';

/** Puts a "Call" button on notifications about an instructor's request (staff phones). */
export async function setUpCallButton(title: string) {
  await Notifications.setNotificationCategoryAsync(CALL_CATEGORY, [
    { identifier: CALL_ACTION, buttonTitle: title, options: { opensAppToForeground: true } },
  ]);
}

export type OpenedNotification = {
  /** The lesson's date, if the notification has one. */
  date?: string;
  /** Set when "Call" was pressed: the instructor to ring. */
  callInstructorId?: string;
};

/** The response handled last, so one press never acts twice. */
let handled = { key: '', at: 0 };

/** A notification was pressed and is being handled: not the moment to restart the app. */
export const notificationJustPressed = () =>
  !!Notifications.getLastNotificationResponse() || Date.now() - handled.at < 60_000;

/**
 * Calls `onOpen` when the user taps a notification or its button, also when that is what
 * started the app: the press then comes before anyone listens and is read afterwards.
 */
export function onNotificationOpened(onOpen: (n: OpenedNotification) => void) {
  const handle = (response: Notifications.NotificationResponse) => {
    const { identifier, content } = response.notification.request;
    const key = `${identifier}/${response.actionIdentifier}`;
    Notifications.clearLastNotificationResponse();
    if (key === handled.key && Date.now() - handled.at < 3000) return;
    handled = { key, at: Date.now() };

    const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
    const call = response.actionIdentifier === CALL_ACTION;
    // Android keeps a notification on screen after its button is pressed.
    if (call) void Notifications.dismissNotificationAsync(identifier).catch(() => {});
    onOpen({
      date: text(content.data?.date),
      callInstructorId: call ? text(content.data?.instructorId) : undefined,
    });
  };
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  const missed = Notifications.getLastNotificationResponse();
  if (missed) handle(missed);
  return () => sub.remove();
}

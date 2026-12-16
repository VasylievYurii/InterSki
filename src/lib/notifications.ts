// Android and iOS. The web build uses notifications.web.ts (no push there).
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Translate } from '@/i18n';

import { removePushToken, savePushToken } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** This device's token, once registered. */
let myToken: string | null = null;

/**
 * Asks for permission, gets this device's Expo push token and stores it on the
 * user's profile, so the Cloud Function can notify them about new students
 * (instructors) and schedule requests (staff).
 * Returns a human-readable reason when push is unavailable.
 */
export async function registerForPush(t: Translate): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!Device.isDevice) return { ok: false, reason: t('push_deviceOnly') };

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('lessons', {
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
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: String(e) };
  }
}

/** Before signing out: the next user of this phone must not get this one's notifications. */
export async function unregisterPush() {
  if (!myToken) return;
  const token = myToken;
  myToken = null;
  await removePushToken(token);
}

/** Calls `onOpen` when the user taps a notification, with the lesson's date if it has one. */
export function onNotificationOpened(onOpen: (date: string | undefined) => void) {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const date = response.notification.request.content.data?.date;
    onOpen(typeof date === 'string' ? date : undefined);
  });
  return () => sub.remove();
}

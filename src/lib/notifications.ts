// Android and iOS. The web build uses notifications.web.ts (no push there).
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { savePushToken } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Asks for permission, gets this device's Expo push token and stores it on the
 * user's profile, so the Cloud Function can notify them about new students.
 * Returns a human-readable reason when push is unavailable.
 */
export async function registerForPush(): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!Device.isDevice) return { ok: false, reason: 'Сповіщення працюють лише на реальному телефоні' };

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('lessons', {
      name: 'Нові заняття',
      // eslint-disable-next-line import/namespace -- exported via `export *`; tsc resolves it
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      lightColor: '#d7ff00',
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return { ok: false, reason: 'Дозвольте сповіщення в налаштуваннях телефону' };

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return { ok: false, reason: 'Не налаштовано EAS projectId (див. README)' };

  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await savePushToken(data);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: String(e) };
  }
}

/** Calls `onOpen` with the lesson date when the instructor taps a notification. */
export function onNotificationOpened(onOpen: (date: string | undefined) => void) {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const date = response.notification.request.content.data?.date;
    onOpen(typeof date === 'string' ? date : undefined);
  });
  return () => sub.remove();
}

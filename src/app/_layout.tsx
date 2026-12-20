import {
  Archivo_400Regular,
  Archivo_600SemiBold,
  Archivo_700Bold,
  Archivo_900Black,
  useFonts,
} from '@expo-google-fonts/archivo';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { HeaderBack } from '@/components/header-back';
import { UpdateBanner } from '@/components/update-banner';
import { I18nProvider, useI18n } from '@/i18n';
import { AuthProvider, useAuth } from '@/lib/auth';
import { usePresenceHeartbeat } from '@/lib/presence';
import { ThemeProvider, indoor, outdoor } from '@/theme';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status, profile, isStaff, isInstructor } = useAuth();
  const { t: tr } = useI18n();
  usePresenceHeartbeat(profile?.id);
  const [fontsLoaded] = useFonts({
    Archivo_400Regular,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_900Black,
  });
  const ready = fontsLoaded && status !== 'loading';

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // Instructors get the high-contrast outdoor theme; reception the indoor one.
  const theme = isInstructor ? outdoor : indoor;

  // On the web a modal opened by its URL has no history: give it its own back arrow.
  const modal = {
    presentation: 'modal' as const,
    headerShown: true,
    ...(Platform.OS === 'web' ? { headerLeft: HeaderBack } : {}),
  };

  return (
    <ThemeProvider theme={theme}>
      <StatusBar style={theme.name === 'outdoor' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>

        <Stack.Protected guard={isStaff}>
          <Stack.Screen name="(staff)" />
          <Stack.Screen name="book" options={{ ...modal, title: tr('book_title') }} />
          <Stack.Screen name="client" options={{ ...modal, title: tr('client_title') }} />
          <Stack.Screen name="client-edit" options={{ ...modal, title: tr('client_edit') }} />
          <Stack.Screen name="new-client" options={{ ...modal, title: tr('clients_new') }} />
          <Stack.Screen name="new-account" options={{ ...modal, title: tr('team_newAccount') }} />
          <Stack.Screen name="instructor" options={{ ...modal, title: tr('instr_title') }} />
        </Stack.Protected>

        <Stack.Protected guard={!!profile}>
          <Stack.Screen
            name="settings"
            options={{
              ...modal,
              title: tr('settings'),
              headerStyle: { backgroundColor: theme.surface },
              headerTintColor: theme.text,
            }}
          />
        </Stack.Protected>

        <Stack.Protected guard={!!profile}>
          <Stack.Screen
            name="weather"
            options={{
              ...modal,
              title: tr('wx_title'),
              headerStyle: { backgroundColor: theme.surface },
              headerTintColor: theme.text,
            }}
          />
        </Stack.Protected>

        {/* An instructor's own days, or staff editing an instructor's. */}
        <Stack.Protected guard={isInstructor || isStaff}>
          <Stack.Screen
            name="work-days"
            options={{
              ...modal,
              title: tr('work_title'),
              headerStyle: { backgroundColor: theme.surface },
              headerTintColor: theme.text,
            }}
          />
        </Stack.Protected>

        <Stack.Protected guard={isInstructor}>
          <Stack.Screen name="(instructor)" />
          <Stack.Screen
            name="messages"
            options={{
              ...modal,
              title: tr('messages_title'),
              headerStyle: { backgroundColor: theme.surface },
              headerTintColor: theme.text,
            }}
          />
        </Stack.Protected>

        <Stack.Protected guard={status === 'signedIn' && !profile}>
          <Stack.Screen name="no-access" />
        </Stack.Protected>
      </Stack>
      <UpdateBanner signedIn={status === 'signedIn'} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <I18nProvider>
        <RootNavigator />
      </I18nProvider>
    </AuthProvider>
  );
}

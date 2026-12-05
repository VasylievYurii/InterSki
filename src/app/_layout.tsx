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

import { AuthProvider, useAuth } from '@/lib/auth';
import { ThemeProvider, indoor, outdoor } from '@/theme';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status, profile, isStaff, isInstructor } = useAuth();
  const [fontsLoaded] = useFonts({ Archivo_400Regular, Archivo_600SemiBold, Archivo_700Bold, Archivo_900Black });
  const ready = fontsLoaded && status !== 'loading';

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // Instructors get the high-contrast outdoor theme; reception and boss the indoor one.
  const theme = isInstructor ? outdoor : indoor;

  return (
    <ThemeProvider theme={theme}>
      <StatusBar style={theme.name === 'outdoor' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>

        <Stack.Protected guard={isStaff}>
          <Stack.Screen name="(staff)" />
          <Stack.Screen
            name="book"
            options={{ presentation: 'modal', headerShown: true, title: 'Нове заняття' }}
          />
        </Stack.Protected>

        <Stack.Protected guard={isInstructor}>
          <Stack.Screen name="(instructor)" />
        </Stack.Protected>

        <Stack.Protected guard={status === 'signedIn' && !profile}>
          <Stack.Screen name="no-access" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

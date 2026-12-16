import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { Pressable, View, type ColorValue } from 'react-native';

import { WeatherButton } from '@/components/weather';

import { useI18n } from '@/i18n';
import { useChangeRequests, usePendingLessons, usePendingScheduleRequests } from '@/lib/hooks';
import { onNotificationOpened, registerForPush } from '@/lib/notifications';
import { fonts, palette, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return (
      <Ionicons
        name={name}
        color={typeof color === 'number' ? undefined : (color ?? undefined)}
        size={size}
      />
    );
  };

function HeaderButtons() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <WeatherButton color={palette.white} />
      <SettingsButton />
    </View>
  );
}

function SettingsButton() {
  const { t } = useI18n();
  return (
    <Pressable
      onPress={() => router.push('/settings')}
      accessibilityRole="button"
      accessibilityLabel={t('settings')}
      hitSlop={12}
      testID="open-settings"
      style={({ pressed }) => ({ paddingHorizontal: 16, opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name="settings-outline" size={24} color={palette.white} />
    </Pressable>
  );
}

export default function StaffTabs() {
  const t = useTheme();
  const { t: tr } = useI18n();
  const pending = usePendingLessons();
  const changes = useChangeRequests();
  const schedules = usePendingScheduleRequests();
  useEffect(() => {
    // Staff hear about schedule requests; without permission the tab badge still shows them.
    void registerForPush(tr);
    return onNotificationOpened(() => router.navigate('/requests'));
    // Register once; a language change does not need a new push token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The tab header is navy, so the status bar icons go light while the tabs are on screen.
  // Modals over the tabs (settings, booking) are light and fall back to the root's dark icons.
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return (
    <>
      {focused && <StatusBar style="light" />}
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: palette.navy },
          headerTintColor: palette.white,
          headerTitleStyle: { fontFamily: fonts.bold },
          tabBarActiveTintColor: t.text,
          tabBarInactiveTintColor: t.textMuted,
          tabBarActiveBackgroundColor: palette.lime,
          tabBarLabelStyle: { fontFamily: fonts.semibold },
          tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.line },
          headerRight: HeaderButtons,
        }}>
        <Tabs.Screen
          name="index"
          options={{ title: tr('tab_schedule'), tabBarIcon: icon('calendar') }}
        />
        <Tabs.Screen
          name="requests"
          options={{
            title: tr('tab_requests'),
            tabBarIcon: icon('hand-left'),
            tabBarBadge:
              pending.data.length + changes.data.length + schedules.data.length || undefined,
          }}
        />
        <Tabs.Screen
          name="clients"
          options={{ title: tr('tab_clients'), tabBarIcon: icon('people') }}
        />
        <Tabs.Screen name="team" options={{ title: tr('tab_team'), tabBarIcon: icon('id-card') }} />
        <Tabs.Screen
          name="stats"
          options={{ title: tr('tab_stats'), tabBarIcon: icon('stats-chart') }}
        />
      </Tabs>
    </>
  );
}

import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { usePendingLessons } from '@/lib/hooks';
import { fonts, palette, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={typeof color === 'number' ? undefined : (color ?? undefined)} size={size} />;
  };

export default function StaffTabs() {
  const t = useTheme();
  const pending = usePendingLessons();
  return (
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
      }}>
      <Tabs.Screen name="index" options={{ title: 'Розклад', tabBarIcon: icon('calendar') }} />
      <Tabs.Screen
        name="requests"
        options={{
          title: 'Запити',
          tabBarIcon: icon('hand-left'),
          tabBarBadge: pending.data.length || undefined,
        }}
      />
      <Tabs.Screen name="clients" options={{ title: 'Клієнти', tabBarIcon: icon('people') }} />
      <Tabs.Screen name="team" options={{ title: 'Команда', tabBarIcon: icon('id-card') }} />
      <Tabs.Screen name="stats" options={{ title: 'Статистика', tabBarIcon: icon('stats-chart') }} />
    </Tabs>
  );
}

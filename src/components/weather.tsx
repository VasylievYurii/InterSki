import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { describeWeather, fmtTemp, useWeather, type HourWeather } from '@/lib/weather';
import { space, useTheme } from '@/theme';

/** Header button: current sky and temperature at Poiana Brașov; opens the forecast. */
export function WeatherButton({ color }: { color: string }) {
  const { t } = useI18n();
  const { data } = useWeather();
  const now = data?.now;
  const w = now ? describeWeather(now.code, now.isDay) : null;
  return (
    <Pressable
      onPress={() => router.push('/weather')}
      accessibilityRole="button"
      accessibilityLabel={
        now && w ? t('wx_buttonA11y', { temp: fmtTemp(now.temp), sky: t(w.label) }) : t('wx_title')
      }
      hitSlop={8}
      testID="open-weather"
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: space.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        opacity: pressed ? 0.6 : 1,
      })}>
      <Ionicons name={w?.icon ?? 'partly-sunny-outline'} size={22} color={color} />
      {now ? (
        <Txt variant="label" color={color}>
          {fmtTemp(now.temp)}
        </Txt>
      ) : null}
    </Pressable>
  );
}

/**
 * Hour by hour from now, scrolling sideways: time, sky, temperature, chance of
 * precipitation. `hours` limits how many are shown.
 */
export function HourlyStrip({ hours = 24 }: { hours?: number }) {
  const th = useTheme();
  const { t } = useI18n();
  const { data, error } = useWeather();

  if (!data) {
    return error ? (
      <Txt variant="caption" muted>
        {t('wx_unavailable')}
      </Txt>
    ) : (
      <ActivityIndicator color={th.text} />
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={t('wx_hourly')}
      contentContainerStyle={{ gap: space.sm }}>
      {data.hours.slice(0, hours).map((h, i) => (
        <HourCell key={h.time} hour={h} first={i === 0} />
      ))}
    </ScrollView>
  );
}

function HourCell({ hour, first }: { hour: HourWeather; first: boolean }) {
  const th = useTheme();
  const { t } = useI18n();
  const w = describeWeather(hour.code, hour.isDay);
  const time = first ? t('wx_now') : hour.time.slice(11, 16);
  const big = th.name === 'outdoor';
  return (
    <View
      accessible
      accessibilityLabel={`${time}: ${fmtTemp(hour.temp)}, ${t(w.label)}${
        hour.precipProb >= 20 ? `, ${hour.precipProb}%` : ''
      }`}
      style={{
        minWidth: big ? 72 : 60,
        paddingVertical: space.sm,
        paddingHorizontal: space.xs,
        alignItems: 'center',
        gap: 4,
        borderRadius: th.radius,
        backgroundColor: first ? th.surfaceAlt : th.surface,
        borderWidth: 1,
        borderColor: th.line,
      }}>
      <Txt variant="caption" muted={!first}>
        {time}
      </Txt>
      <Ionicons name={w.icon} size={big ? 28 : 22} color={th.text} />
      <Txt variant="label">{fmtTemp(hour.temp)}</Txt>
      <Txt variant="caption" muted>
        {hour.precipProb >= 20 ? `${hour.precipProb}%` : ' '}
      </Txt>
    </View>
  );
}

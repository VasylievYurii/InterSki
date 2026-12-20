import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { HeroStats } from '@/components/person-hero';
import { Card, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useScheduleSettings } from '@/lib/hooks';
import { fmtDayLong, fmtDayShort } from '@/lib/time';
import {
  describeWeather,
  fmtTemp,
  type DayWeather,
  type HourWeather,
  type Weather,
} from '@/lib/weather';
import { fonts, palette, space, useTheme } from '@/theme';

/** The dark card on top: the weather at the resort right now. */
export function WeatherNow({ data: { now, days } }: { data: Weather }) {
  const th = useTheme();
  const { t } = useI18n();
  const w = describeWeather(now.code, now.isDay);
  const temp = Math.round(60 * th.fontScale);
  const today = days[0];
  return (
    <View
      style={[
        styles.now,
        {
          borderRadius: th.radius,
          backgroundColor: th.name === 'outdoor' ? th.surfaceAlt : palette.navy,
        },
      ]}>
      <Txt variant="label" color={palette.white}>
        {t('wx_place')}
      </Txt>
      <View style={styles.nowLine}>
        <Txt
          color={palette.white}
          style={{ fontFamily: fonts.black, fontSize: temp, lineHeight: Math.round(temp * 1.1) }}>
          {fmtTemp(now.temp)}
        </Txt>
        <Ionicons name={w.icon} size={temp} color={palette.lime} />
      </View>
      <HeroStats
        items={[
          { label: t('wx_sky'), value: t(w.label) },
          { label: t('wx_windTitle'), value: t('wx_windShort', { n: Math.round(now.wind) }) },
          ...(today
            ? [
                {
                  label: t('calendar_today'),
                  value: `${fmtTemp(today.min)}…${fmtTemp(today.max)}`,
                },
              ]
            : []),
        ]}
      />
    </View>
  );
}

/** One day of the week ahead; a tap shows its hours. */
export function WeatherDayTile({
  day,
  today,
  selected,
  onPress,
}: {
  day: DayWeather;
  today: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const th = useTheme();
  const { t, locale } = useI18n();
  const w = describeWeather(day.code);
  const fg = selected ? th.onAccent : th.text;
  return (
    <Pressable
      testID={`wx-day-${day.date}`}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${fmtDayLong(day.date, locale)}: ${t(w.label)}, ${fmtTemp(day.min)} … ${fmtTemp(day.max)}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.day,
        {
          minWidth: 68 * th.fontScale,
          borderRadius: th.radius,
          backgroundColor: selected ? th.accent : th.surface,
          borderColor: selected ? th.accent : th.line,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <Txt variant="caption" color={fg} style={styles.dayName}>
        {today ? t('calendar_today') : fmtDayShort(day.date, locale).weekday}
      </Txt>
      <Ionicons name={w.icon} size={24 * th.fontScale} color={fg} />
      <Txt variant="label" color={fg} style={{ fontFamily: fonts.bold }}>
        {fmtTemp(day.max)}
      </Txt>
      <Txt variant="caption" color={fg}>
        {fmtTemp(day.min)}
      </Txt>
    </Pressable>
  );
}

/** A day hour by hour: the hours the school works; the rest opens with a tap. */
export function WeatherHours({
  day,
  hours,
  today,
}: {
  day: DayWeather;
  hours: HourWeather[];
  today: boolean;
}) {
  const th = useTheme();
  const { t, locale } = useI18n();
  const { dayStartMin, dayEndMin } = useScheduleSettings();
  const [all, setAll] = useState(false);
  const atSchool = hours.filter((h) => {
    const min = Number(h.time.slice(11, 13)) * 60;
    return min >= dayStartMin && min < dayEndMin;
  });
  // In the evening there are no school hours left today: show what there is.
  const shown = all || !atSchool.length ? hours : atSchool;
  // As they are written: equal numbers stand in one line.
  const temps = shown.map((h) => Math.round(h.temp));
  const min = Math.min(...temps);
  const span = Math.max(1, Math.max(...temps) - min);
  const facts = [
    t(describeWeather(day.code).label),
    day.precipProb >= 20 ? `${day.precipProb}%` : null,
    day.snowfall >= 0.5 ? t('wx_snowCm', { n: Math.round(day.snowfall) }) : null,
    t('wx_wind', { n: Math.round(day.wind) }),
  ];
  return (
    <Card style={{ gap: 0, paddingBottom: space.xs }}>
      <View style={{ paddingBottom: space.md }}>
        <Txt variant="heading" style={{ textTransform: 'capitalize' }}>
          {fmtDayLong(day.date, locale)}
        </Txt>
        <Txt variant="caption" muted>
          {facts.filter(Boolean).join(' · ')}
        </Txt>
      </View>
      {shown.map((h) => (
        <HourRow
          key={h.time}
          hour={h}
          now={today && h === hours[0]}
          warmth={(Math.round(h.temp) - min) / span}
        />
      ))}
      {shown.length < hours.length ? (
        <Pressable
          testID="wx-all-hours"
          accessibilityRole="button"
          onPress={() => setAll(true)}
          style={({ pressed }) => [
            styles.more,
            { minHeight: th.touch, borderTopColor: th.line, opacity: pressed ? 0.6 : 1 },
          ]}>
          <Txt variant="label">{t('wx_allHours')}</Txt>
        </Pressable>
      ) : null}
    </Card>
  );
}

function HourRow({
  hour: h,
  now,
  warmth,
}: {
  hour: HourWeather;
  now: boolean;
  /** 0 = the coldest of the shown hours, 1 = the warmest: how far right the temperature sits. */
  warmth: number;
}) {
  const th = useTheme();
  const { t } = useI18n();
  const w = describeWeather(h.code, h.isDay);
  const time = now ? t('wx_now') : h.time.slice(11, 16);
  const wind = t('wx_windShort', { n: Math.round(h.wind) });
  const wet = h.precipProb >= 20 ? `${h.precipProb}%` : null;
  return (
    <View
      accessible
      accessibilityLabel={[time, fmtTemp(h.temp), t(w.label), wet, wind].filter(Boolean).join(', ')}
      style={[styles.hour, { borderTopColor: th.line }]}>
      <Txt variant="label" numberOfLines={1} style={{ width: 50 * th.fontScale }}>
        {time}
      </Txt>
      <Ionicons name={w.icon} size={22 * th.fontScale} color={th.text} />
      <View style={styles.scale}>
        <View style={{ flex: warmth }} />
        <View style={[styles.temp, { backgroundColor: th.accent }]}>
          <Txt variant="label" color={th.onAccent} style={{ fontFamily: fonts.bold }}>
            {fmtTemp(h.temp)}
          </Txt>
        </View>
        <View style={{ flex: 1 - warmth }} />
      </View>
      <View style={{ alignItems: 'flex-end', minWidth: 50 * th.fontScale }}>
        <Txt variant="caption" muted>
          {wind}
        </Txt>
        {wet ? (
          <Txt variant="caption" style={{ fontFamily: fonts.semibold }}>
            {wet}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  now: { padding: space.lg, gap: space.sm },
  nowLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: space.xs,
    borderWidth: 1,
    paddingVertical: space.md,
  },
  dayName: { fontFamily: fonts.semibold, textTransform: 'capitalize' },
  hour: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderTopWidth: 1,
    paddingVertical: space.sm,
    minHeight: 50,
  },
  scale: { flex: 1, flexDirection: 'row' },
  temp: { borderRadius: 999, paddingHorizontal: space.md, paddingVertical: 3 },
  more: { alignItems: 'center', justifyContent: 'center', borderTopWidth: 1 },
});

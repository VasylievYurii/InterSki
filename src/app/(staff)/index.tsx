import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { LessonCard } from '@/components/lesson-card';
import { loadByDay, MonthCalendar } from '@/components/month-calendar';
import { Button, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { dayAvailability } from '@/lib/availability';
import {
  useLessonsBetween,
  useLessonsFrom,
  useScheduleSettings,
  useStaff,
  useWorkSchedules,
} from '@/lib/hooks';
import { fmtDayLong, fmtTime, monthRange, todayISO } from '@/lib/time';
import { space, useTheme } from '@/theme';

/**
 * Reception's main screen. The month calendar shows how busy each day is;
 * a client calls → pick the day → tap a free time (the number is how many
 * instructors are free) → booking form opens.
 */
export default function Schedule() {
  const t = useTheme();
  const { t: tr, locale } = useI18n();
  const [date, setDate] = useState(todayISO());
  const settings = useScheduleSettings();
  const { instructors, everyone: staff } = useStaff();
  // One live query per month; the selected day is filtered from it.
  const { from, to } = monthRange(date);
  const month = useLessonsBetween(from, to);
  const upcoming = useLessonsFrom(todayISO()).data;
  const { works, error: worksError } = useWorkSchedules(from, to);
  const load = useMemo(() => loadByDay(month.data), [month.data]);
  const dayLessons = useMemo(() => month.data.filter((l) => l.date === date), [month.data, date]);
  const capacityMin =
    instructors.filter((i) => i.active).length * (settings.dayEndMin - settings.dayStartMin);

  const slots = useMemo(
    () => dayAvailability(settings, instructors, dayLessons, date, works),
    [settings, instructors, dayLessons, date, works],
  );
  const active = dayLessons.filter((l) => l.status !== 'cancelled');
  // Desk/web: calendar and the chosen day side by side, so the whole month stays in view.
  const wide = useWindowDimensions().width >= 900;

  return (
    <Screen edges={['left', 'right']}>
      <View style={wide ? styles.columns : styles.stack}>
        <View style={wide ? styles.calendarCol : undefined}>
          <MonthCalendar
            value={date}
            onChange={setDate}
            load={load}
            capacityMin={capacityMin}
            tall={wide}
          />
        </View>
        <View style={wide ? styles.dayCol : styles.stack}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="title" style={{ textTransform: 'capitalize' }}>
              {fmtDayLong(date, locale)}
            </Txt>
            <Button
              title={tr('schedule_addLesson')}
              onPress={() => router.push({ pathname: '/book', params: { date } })}
            />
          </Row>

          <Txt variant="heading">{tr('schedule_freeTime')}</Txt>
          <Txt variant="caption" muted>
            {tr('schedule_freeHint')}
          </Txt>
          <View style={styles.grid}>
            {slots.map(({ startMin, free }) => {
              const none = free.length === 0;
              return (
                <Pressable
                  key={startMin}
                  disabled={none}
                  onPress={() =>
                    router.push({
                      pathname: '/book',
                      params: { date, start: String(startMin) },
                    })
                  }
                  style={({ pressed }) => [
                    styles.slot,
                    {
                      borderRadius: t.radius,
                      backgroundColor: none ? t.surfaceAlt : t.accent,
                      borderColor: none ? t.line : t.primary,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}>
                  <Txt variant="heading" color={none ? t.textMuted : t.onAccent}>
                    {fmtTime(startMin)}
                  </Txt>
                  <Txt variant="caption" color={none ? t.textMuted : t.onAccent}>
                    {none ? tr('schedule_busy') : tr('schedule_freeCount', { n: free.length })}
                  </Txt>
                </Pressable>
              );
            })}
          </View>

          <Txt variant="heading">{tr('schedule_lessons', { n: active.length })}</Txt>
          <ErrorText text={month.error ?? worksError} />
          {active.length === 0 && !month.loading ? (
            <Empty
              icon="calendar-clear-outline"
              title={tr('schedule_empty')}
              text={tr('schedule_emptyHint')}
            />
          ) : null}
          {active.map((l) => (
            <LessonCard key={l.id} lesson={l} upcoming={upcoming} staff={staff} />
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.lg },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  calendarCol: { flex: 1.25, position: 'sticky' as 'relative', top: 0 },
  dayCol: { flex: 1, gap: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  slot: {
    width: 104,
    paddingVertical: space.md,
    alignItems: 'center',
    borderWidth: 1.5,
    gap: 2,
  },
});

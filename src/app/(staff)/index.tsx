import Ionicons from '@expo/vector-icons/Ionicons';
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
import { palette, space, useTheme } from '@/theme';

/** Free-time tiles in a row. */
const PER_ROW = 4;

/**
 * Reception's main screen. The month calendar shows how busy each day is;
 * a client calls → pick the day → tap a free time (the number is how many
 * instructors are free; the more of them, the brighter the tile) → booking form opens.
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
  const rows = Array.from({ length: Math.ceil(slots.length / PER_ROW) }, (_, i) =>
    slots.slice(i * PER_ROW, (i + 1) * PER_ROW),
  );
  const team = instructors.filter((i) => i.active).length;
  const active = dayLessons.filter((l) => l.status !== 'cancelled');
  const waiting = active.filter((l) => l.status === 'pending').length;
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
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <View style={{ flexShrink: 1, gap: 2 }}>
              <Txt variant="title" style={[styles.day, !wide && styles.dayNarrow]}>
                {fmtDayLong(date, locale)}
              </Txt>
              {active.length ? (
                <Txt variant="label" muted>
                  {tr('calendar_lessons', { n: active.length })}
                  {waiting ? (
                    <Txt variant="label" color={t.warning}>
                      {` · ${tr('schedule_waiting', { n: waiting })}`}
                    </Txt>
                  ) : null}
                </Txt>
              ) : null}
            </View>
            <Button
              title={tr('schedule_addLesson')}
              style={{ paddingHorizontal: space.lg }}
              onPress={() => router.push({ pathname: '/book', params: { date } })}
            />
          </Row>

          <View style={{ gap: space.sm }}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Txt variant="heading" style={{ flexShrink: 0 }}>
                {tr('schedule_freeTime')}
              </Txt>
              <Txt variant="caption" muted style={{ flexShrink: 1, textAlign: 'right' }}>
                {tr('schedule_freeHint')}
              </Txt>
            </Row>
            {rows.map((row) => (
              <View key={row[0].startMin} style={styles.gridRow}>
                {row.map(({ startMin, free }) => {
                  const none = free.length === 0;
                  const fg = none ? t.textMuted : t.onAccent;
                  const count = none
                    ? tr('schedule_busy')
                    : tr('schedule_freeCount', { n: free.length });
                  return (
                    <Pressable
                      key={startMin}
                      disabled={none}
                      accessibilityRole="button"
                      accessibilityLabel={`${fmtTime(startMin)}, ${count}`}
                      testID={`slot-${startMin}`}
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
                          backgroundColor: none ? t.surfaceAlt : freeShade(free.length, team),
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}>
                      <Txt variant="label" color={fg}>
                        {fmtTime(startMin)}
                      </Txt>
                      {none ? (
                        <Txt variant="caption" color={fg}>
                          {count}
                        </Txt>
                      ) : (
                        <View style={styles.freeCount}>
                          <Ionicons name="person" size={12} color={fg} />
                          <Txt variant="caption" color={fg}>
                            {free.length}
                          </Txt>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
                {/* A short last row keeps the width of the tiles above it. */}
                {Array.from({ length: PER_ROW - row.length }, (_, i) => (
                  <View key={i} style={{ flex: 1 }} />
                ))}
              </View>
            ))}
          </View>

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

/** Brand lime, paler the fewer of the team are free. */
const freeShade = (free: number, team: number) => {
  const share = free / Math.max(1, team);
  return share >= 0.6 ? palette.lime : share >= 0.3 ? '#e4fb58' : '#eefab0';
};

const styles = StyleSheet.create({
  stack: { gap: space.lg },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  calendarCol: { flex: 1.25, position: 'sticky' as 'relative', top: 0 },
  dayCol: { flex: 1, gap: space.lg },
  day: { textTransform: 'capitalize' },
  // Keeps the date on one line next to the button on a phone.
  dayNarrow: { fontSize: 22, lineHeight: 26 },
  gridRow: { flexDirection: 'row', gap: space.sm },
  slot: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 },
  freeCount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});

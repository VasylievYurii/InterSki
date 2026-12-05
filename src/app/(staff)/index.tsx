import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DayStrip } from '@/components/day-strip';
import { StatusBadge } from '@/components/status-badge';
import { Button, Card, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { dayAvailability } from '@/lib/availability';
import { useLessonsOnDate, useScheduleSettings, useStaff } from '@/lib/hooks';
import { fmtDayLong, fmtRange, fmtTime, todayISO } from '@/lib/time';
import { space, useTheme } from '@/theme';

/**
 * Reception's main screen. A client calls → pick the day → tap a free time
 * (the number is how many instructors are free) → booking form opens.
 */
export default function Schedule() {
  const t = useTheme();
  const { t: tr, locale } = useI18n();
  const [date, setDate] = useState(todayISO());
  const settings = useScheduleSettings();
  const { instructors } = useStaff();
  const lessons = useLessonsOnDate(date);

  const slots = useMemo(
    () => dayAvailability(settings, instructors, lessons.data),
    [settings, instructors, lessons.data],
  );
  const active = lessons.data.filter((l) => l.status !== 'cancelled');

  return (
    <Screen edges={['left', 'right']}>
      <DayStrip value={date} onChange={setDate} />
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
                router.push({ pathname: '/book', params: { date, start: String(startMin) } })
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
      <ErrorText text={lessons.error} />
      {active.length === 0 && !lessons.loading ? <Empty text={tr('schedule_empty')} /> : null}
      {active.map((l) => (
        <Card key={l.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="heading">{fmtRange(l.startMin, l.durationMin)}</Txt>
            <StatusBadge status={l.status} />
          </Row>
          <Txt variant="label">
            {l.clientName || tr('noClient')} {l.participants > 1 ? `· ${tr('people', { n: l.participants })}` : ''}
          </Txt>
          <Txt muted>
            {l.instructorName || tr('schedule_noInstructor')} ·{' '}
            {tr(l.discipline)} · {l.price} lei
          </Txt>
          {l.clientPhone ? <Txt muted>{l.clientPhone}</Txt> : null}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  slot: {
    width: 104,
    paddingVertical: space.md,
    alignItems: 'center',
    borderWidth: 1.5,
    gap: 2,
  },
});

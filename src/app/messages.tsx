import { useMemo, useState } from 'react';

import { ChipStrip, EventCard } from '@/components/lesson-history';
import { ScheduleEventCard } from '@/components/schedule-request';
import { Button, Chip, Empty, ErrorText, Loading, Row, Screen } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useInstructorLessons, useScheduleRequestsOf } from '@/lib/hooks';
import { lessonEvents, sentToInstructor, type KindFilter } from '@/lib/lesson-events';
import { addDays, fromISODate, todayISO } from '@/lib/time';
import { scheduleEvents } from '@/lib/work-schedule';

const PERIODS = { week: -6, month: -29 } as const;
const KINDS = [
  'booked',
  'edited',
  'cancelled',
  'answer',
  'schedule',
] as const satisfies KindFilter[];
const PAGE = 30;

/**
 * `/messages`: what staff told an instructor about their lessons (the bell in their header).
 * Built from the history of the lessons they can read, so a lesson given to someone else
 * takes its messages with it.
 */
export default function Messages() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const today = todayISO();
  const [period, setPeriod] = useState<keyof typeof PERIODS>('month');
  const [kind, setKind] = useState<KindFilter | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const from = addDays(today, PERIODS[period]);
  const lessons = useInstructorLessons(profile?.id, from, addDays(today, 365));
  const requests = useScheduleRequestsOf(profile?.id);
  // No staff list: instructors can't read other profiles; names are stored in the history.
  const events = useMemo(
    () =>
      [
        ...lessonEvents(lessons.data, [], fromISODate(from).getTime()).filter(sentToInstructor),
        ...scheduleEvents(requests.data, fromISODate(from).getTime()).filter((e) => e.byStaff),
      ].sort((a, b) => b.at - a.at),
    [lessons.data, requests.data, from],
  );
  const shown = kind ? events.filter((e) => e.kind === kind) : events;

  return (
    <Screen edges={['left', 'right', 'bottom']} contentStyle={{ maxWidth: 560 }}>
      <Row>
        {(['week', 'month'] as const).map((p) => (
          <Chip
            key={p}
            label={t(`events_period_${p}`)}
            selected={p === period}
            onPress={() => {
              setPeriod(p);
              setLimit(PAGE);
            }}
          />
        ))}
      </Row>
      <ChipStrip>
        {[null, ...KINDS].map((k) => (
          <Chip
            key={k ?? 'all'}
            label={t(k ? `events_${k}` : 'events_all')}
            selected={k === kind}
            onPress={() => {
              setKind(k);
              setLimit(PAGE);
            }}
          />
        ))}
      </ChipStrip>

      <ErrorText text={lessons.error ?? requests.error} />
      {lessons.loading || requests.loading ? (
        <Loading />
      ) : shown.length ? null : (
        <Empty icon="notifications-outline" text={t('messages_empty')} />
      )}
      {shown.slice(0, limit).map((e) =>
        e.kind === 'schedule' ? (
          <ScheduleEventCard key={e.key} event={e} />
        ) : (
          <EventCard key={e.key} event={e} />
        ),
      )}
      {shown.length > limit ? (
        <Button title={t('events_more')} kind="secondary" onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </Screen>
  );
}

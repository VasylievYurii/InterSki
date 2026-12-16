import { useMemo, useState } from 'react';

import { ChipStrip, EventCard } from '@/components/lesson-history';
import { Button, Chip, Empty, ErrorText, Loading, Row, Screen } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useInstructorLessons } from '@/lib/hooks';
import { lessonEvents, sentToInstructor, type EventKind } from '@/lib/lesson-events';
import { addDays, fromISODate, todayISO } from '@/lib/time';

const PERIODS = { week: -6, month: -29 } as const;
const KINDS = ['booked', 'edited', 'cancelled', 'answer'] as const satisfies EventKind[];
const PAGE = 30;

/**
 * `/messages`: what staff told an instructor about their lessons (Settings → Messages).
 * Built from the history of the lessons they can read, so a lesson given to someone else
 * takes its messages with it.
 */
export default function Messages() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const today = todayISO();
  const [period, setPeriod] = useState<keyof typeof PERIODS>('month');
  const [kind, setKind] = useState<EventKind | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const from = addDays(today, PERIODS[period]);
  const lessons = useInstructorLessons(profile?.id, from, addDays(today, 365));
  // No staff list: instructors can't read other profiles; names are stored in the history.
  const events = useMemo(
    () => lessonEvents(lessons.data, [], fromISODate(from).getTime()).filter(sentToInstructor),
    [lessons.data, from],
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

      <ErrorText text={lessons.error} />
      {lessons.loading ? (
        <Loading />
      ) : shown.length ? null : (
        <Empty icon="notifications-outline" text={t('messages_empty')} />
      )}
      {shown.slice(0, limit).map((e) => (
        <EventCard key={e.key} event={e} />
      ))}
      {shown.length > limit ? (
        <Button title={t('events_more')} kind="secondary" onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </Screen>
  );
}

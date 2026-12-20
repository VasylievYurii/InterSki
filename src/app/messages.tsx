import { useEffect, useState } from 'react';

import { EventFeed } from '@/components/event-feed';
import { FilterBar } from '@/components/lesson-history';
import { Button, Card, Chip, Empty, ErrorText, Loading, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import type { KindFilter } from '@/lib/lesson-events';
import { markMessagesSeen, MESSAGE_DAYS, useMessagesSeen, useMyMessages } from '@/lib/messages';
import { addDays, todayISO } from '@/lib/time';
import { space } from '@/theme';

const PERIODS = { week: -6, month: 1 - MESSAGE_DAYS } as const;
const KINDS = [
  'booked',
  'edited',
  'cancelled',
  'answer',
  'schedule',
] as const satisfies KindFilter[];
const PAGE = 30;

/** `/messages`: what staff told an instructor about their lessons (the bell in their header). */
export default function Messages() {
  const { profile } = useAuth();
  const seen = useMessagesSeen(profile?.id);
  if (!profile || seen === undefined) return <Loading />;
  return <MessageList userId={profile.id} seen={seen} />;
}

function MessageList({ userId, seen }: { userId: string; seen: number | null }) {
  const { t } = useI18n();
  const [period, setPeriod] = useState<keyof typeof PERIODS>('month');
  const [kind, setKind] = useState<KindFilter | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState(false);
  // What was unread on opening stays marked as new until the screen is closed.
  const [newSince] = useState(seen ?? Infinity);

  const { events, loading, error } = useMyMessages(userId, addDays(todayISO(), PERIODS[period]));
  const newest = events[0]?.at;
  useEffect(() => {
    if (newest) markMessagesSeen(userId, newest);
  }, [userId, newest]);
  const shown = kind ? events.filter((e) => e.kind === kind) : events;

  const active = period !== 'month' || !!kind;

  return (
    <Screen edges={['left', 'right', 'bottom']} contentStyle={{ maxWidth: 560 }}>
      <FilterBar
        open={open}
        onToggle={() => setOpen(!open)}
        active={active}
        summary={[t(`events_period_${period}`), kind ? t(`events_${kind}`) : null]
          .filter(Boolean)
          .join(' · ')}
        count={loading ? null : shown.length}
      />
      {open ? (
        <Card style={{ gap: space.md }}>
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
                testID={`period-${p}`}
              />
            ))}
          </Row>
          <Txt variant="caption" muted>
            {t('events_kind')}
          </Txt>
          <Row>
            {[null, ...KINDS].map((k) => (
              <Chip
                key={k ?? 'all'}
                label={t(k ? `events_${k}` : 'events_all')}
                selected={k === kind}
                onPress={() => {
                  setKind(k);
                  setLimit(PAGE);
                  // The big outdoor chips cover the list: fold them to show the result.
                  setOpen(false);
                }}
                testID={`kind-${k ?? 'all'}`}
              />
            ))}
          </Row>
          {active ? (
            <Button
              title={t('events_reset')}
              kind="secondary"
              onPress={() => {
                setPeriod('month');
                setKind(null);
                setLimit(PAGE);
                setOpen(false);
              }}
              testID="filter-reset"
            />
          ) : null}
        </Card>
      ) : null}

      <ErrorText text={error} />
      {loading ? (
        <Loading />
      ) : shown.length ? null : (
        <Empty
          icon="notifications-outline"
          text={t(events.length ? 'events_noMatch' : 'messages_empty')}
        />
      )}
      <EventFeed events={shown.slice(0, limit)} forInstructor newSince={newSince} />
      {shown.length > limit ? (
        <Button title={t('events_more')} kind="secondary" onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </Screen>
  );
}

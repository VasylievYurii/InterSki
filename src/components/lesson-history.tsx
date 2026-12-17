import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { describeChange, formatStamp } from '@/components/lesson-audit';
import { ScheduleEventCard } from '@/components/schedule-request';
import { Button, Card, Chip, Empty, ErrorText, Field, Loading, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useLessonsTouchedSince, useScheduleRequestsSince, useStaff } from '@/lib/hooks';
import {
  EVENT_KINDS,
  eventMatches,
  lessonEvents,
  scheduleEventMatches,
  SEARCH_SCOPES,
  type KindFilter,
  type LessonEvent,
  type SearchScope,
} from '@/lib/lesson-events';
import { sizeText } from '@/lib/lesson-size';
import { addDays, fmtDayLong, fmtRange, fromISODate, seasonRange, todayISO } from '@/lib/time';
import { lessonName } from '@/lib/types';
import { scheduleEvents } from '@/lib/work-schedule';
import { space } from '@/theme';

const PERIODS = ['week', 'month', 'season'] as const;
type HistoryPeriod = (typeof PERIODS)[number];

const PAGE = 50;

/**
 * Requests → History: what instructors asked for, how staff answered, and who booked,
 * changed or cancelled lessons. Built from lessons/{id}.history; tap an entry to open
 * its lesson. A reservation the instructor withdrew is deleted, so it isn't here.
 */
export function LessonHistory() {
  const { t } = useI18n();
  const today = todayISO();
  const [period, setPeriod] = useState<HistoryPeriod>('week');
  const [kind, setKind] = useState<KindFilter | null>(null);
  const [scope, setScope] = useState<SearchScope>('all');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const from =
    period === 'season' ? seasonRange(today).from : addDays(today, period === 'week' ? -6 : -29);
  const lessons = useLessonsTouchedSince(from);
  const requests = useScheduleRequestsSince(from);
  const staff = useStaff();

  const events = useMemo(
    () =>
      [
        ...lessonEvents(lessons.data, staff.everyone, fromISODate(from).getTime()),
        ...scheduleEvents(requests.data, fromISODate(from).getTime()),
      ].sort((a, b) => b.at - a.at),
    [lessons.data, requests.data, staff.everyone, from],
  );
  const shown = useMemo(
    () =>
      events.filter(
        (e) =>
          (!kind || e.kind === kind) &&
          (e.kind === 'schedule'
            ? scheduleEventMatches(e, search, scope)
            : eventMatches(e, search, scope)),
      ),
    [events, kind, search, scope],
  );

  // A new filter starts from the top of the list again.
  const pick =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setLimit(PAGE);
    };

  return (
    <>
      <Row>
        {PERIODS.map((p) => (
          <Chip
            key={p}
            label={t(`events_period_${p}`)}
            selected={p === period}
            onPress={() => pick(setPeriod)(p)}
          />
        ))}
      </Row>
      <Field
        label={t('events_search')}
        value={search}
        autoCorrect={false}
        onChangeText={pick(setSearch)}
      />
      <ChipStrip>
        {SEARCH_SCOPES.map((s) => (
          <Chip
            key={s}
            label={t(`events_scope_${s}`)}
            selected={s === scope}
            onPress={() => pick(setScope)(s)}
          />
        ))}
      </ChipStrip>
      <View style={{ gap: space.xs }}>
        <Txt variant="caption" muted>
          {t('events_kind')}
        </Txt>
        <ChipStrip>
          <Chip label={t('events_all')} selected={!kind} onPress={() => pick(setKind)(null)} />
          {[...EVENT_KINDS, 'schedule' as const].map((k) => (
            <Chip
              key={k}
              label={t(`events_${k}`)}
              selected={k === kind}
              onPress={() => pick(setKind)(k)}
            />
          ))}
        </ChipStrip>
      </View>

      <ErrorText text={lessons.error ?? requests.error ?? staff.error} />
      {lessons.loading || requests.loading || staff.loading ? (
        <Loading />
      ) : shown.length ? (
        <Txt variant="caption" muted>
          {t('events_count', { n: shown.length })}
        </Txt>
      ) : (
        <Empty icon="time-outline" text={events.length ? t('events_noMatch') : t('events_empty')} />
      )}
      {shown
        .slice(0, limit)
        .map((e) =>
          e.kind === 'schedule' ? (
            <ScheduleEventCard key={e.key} event={e} />
          ) : (
            <EventCard
              key={e.key}
              event={e}
              onPress={() => router.push({ pathname: '/book', params: { id: e.lesson.id } })}
            />
          ),
        )}
      {shown.length > limit ? (
        <Button title={t('events_more')} kind="secondary" onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </>
  );
}

/** One line of chips that scrolls sideways, so the filters don't push the list down. */
export function ChipStrip({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: space.sm }}>
      {children}
    </ScrollView>
  );
}

/** Without `onPress` the card is only for reading (instructors can't open the lesson form). */
export function EventCard({ event: e, onPress }: { event: LessonEvent; onPress?: () => void }) {
  const { t, locale } = useI18n();
  const { lesson: l, entry } = e;
  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={onPress ? t('events_open') : undefined}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="label">{t(`events_${e.kind}`)}</Txt>
          <Txt variant="caption" muted>
            {formatStamp(entry.at, locale)}
          </Txt>
        </Row>
        <Txt>
          {e.byName || t('audit_unknown')} · {describeChange(entry, t, e.aboutCancel)}
          {e.seriesCount ? ` · ${t('events_series', { n: e.seriesCount })}` : ''}
        </Txt>
        {entry.reason ? <Txt>{t(`cancel_${entry.reason}`)}</Txt> : null}
        {entry.note ? <Txt muted>“{entry.note}”</Txt> : null}
        {entry.from && entry.to ? (
          <Txt>
            {sizeText(entry.from, t)} → {sizeText(entry.to, t)}
          </Txt>
        ) : null}
        <Txt variant="caption" muted>
          {fmtDayLong(l.date, locale)}, {fmtRange(l.startMin, l.durationMin)}
          {'\n'}
          {[lessonName(l) || t('noClient'), l.instructorName].filter(Boolean).join(' · ')}
        </Txt>
      </Card>
    </Pressable>
  );
}

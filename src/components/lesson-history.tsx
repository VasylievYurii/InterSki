import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { EventFeed } from '@/components/event-feed';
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
  type SearchScope,
} from '@/lib/lesson-events';
import { addDays, fromISODate, seasonRange, todayISO } from '@/lib/time';
import { scheduleEvents } from '@/lib/work-schedule';
import { space, useTheme } from '@/theme';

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
  const [open, setOpen] = useState(false);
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

  const loading = lessons.loading || requests.loading || staff.loading;
  const query = search.trim();
  const active = period !== 'week' || !!kind || !!query;
  // What the list shows, readable while the filters are folded away.
  const summary = [
    t(`events_period_${period}`),
    kind ? t(`events_${kind}`) : null,
    query ? `${scope === 'all' ? '' : `${t(`events_scope_${scope}`)}: `}“${query}”` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const reset = () => {
    setPeriod('week');
    setKind(null);
    setScope('all');
    setSearch('');
    setLimit(PAGE);
  };

  return (
    <>
      <FilterBar
        open={open}
        onToggle={() => setOpen(!open)}
        active={active}
        summary={summary}
        count={loading ? null : shown.length}
      />
      {open ? (
        <Card style={{ gap: space.md }}>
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
          <Field
            label={t('events_search')}
            value={search}
            autoCorrect={false}
            onChangeText={pick(setSearch)}
            testID="history-search"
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
          {active ? <Button title={t('events_reset')} kind="secondary" onPress={reset} /> : null}
        </Card>
      ) : null}

      <ErrorText text={lessons.error ?? requests.error ?? staff.error} />
      {loading ? (
        <Loading />
      ) : shown.length ? null : (
        <Empty icon="time-outline" text={events.length ? t('events_noMatch') : t('events_empty')} />
      )}
      <EventFeed
        events={shown.slice(0, limit)}
        onOpen={(id) => router.push({ pathname: '/book', params: { id } })}
      />
      {shown.length > limit ? (
        <Button title={t('events_more')} kind="secondary" onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </>
  );
}

/**
 * The one button the filters are folded behind, and next to it what the list shows now.
 * Lime while something is filtered.
 */
export function FilterBar({
  open,
  onToggle,
  active,
  summary,
  count,
}: {
  open: boolean;
  onToggle: () => void;
  active: boolean;
  summary: string;
  /** null while loading. */
  count: number | null;
}) {
  const { t } = useI18n();
  const th = useTheme();
  const fg = active ? th.onAccent : th.text;
  return (
    <View style={styles.bar}>
      <Pressable
        testID="history-filter"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => [
          styles.toggle,
          {
            minHeight: Math.max(48, th.touch - 8),
            backgroundColor: active ? th.accent : th.surface,
            borderColor: active ? th.accent : th.line,
            opacity: pressed ? 0.75 : 1,
          },
        ]}>
        <Ionicons name="options-outline" size={20} color={fg} />
        <Txt variant="label" color={fg}>
          {t('events_filter')}
        </Txt>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={fg} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Txt variant="label">{summary}</Txt>
        {count === null ? null : (
          <Txt variant="caption" muted>
            {t('events_count', { n: count })}
          </Txt>
        )}
      </View>
    </View>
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

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: 999,
    borderWidth: 1.5,
  },
});

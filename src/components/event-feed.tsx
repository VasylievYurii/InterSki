import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ScheduleChanges, ScheduleReasonText } from '@/components/schedule-request';
import { Card, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import type { StringKey } from '@/i18n/en';
import type { LessonEvent } from '@/lib/lesson-events';
import { sizeText } from '@/lib/lesson-size';
import { addDays, fmtDayLong, fmtRange, todayISO, toISODate } from '@/lib/time';
import { lessonName, type LessonAction } from '@/lib/types';
import { fmtDays, type ScheduleEvent } from '@/lib/work-schedule';
import { fonts, palette, space, useTheme, type Theme } from '@/theme';

export type FeedEvent = LessonEvent | ScheduleEvent;

/**
 * How much an entry matters, from loud to quiet: a lesson is lost, staff said no, somebody
 * asks or a lesson moved, staff said yes, a new lesson, and the rest.
 */
type Tone = 'lost' | 'no' | 'ask' | 'yes' | 'new' | 'quiet';
type Look = { icon: ComponentProps<typeof Ionicons>['name']; tone: Tone; title: StringKey };

const LESSON_LOOKS: Record<LessonAction, Look> = {
  created: { icon: 'calendar', tone: 'new', title: 'events_booked' },
  edited: { icon: 'pencil', tone: 'quiet', title: 'events_edited' },
  confirmed: { icon: 'checkmark', tone: 'yes', title: 'events_confirmed' },
  declined: { icon: 'close', tone: 'no', title: 'events_declined' },
  cancelled: { icon: 'close', tone: 'lost', title: 'events_cancelled' },
  changeRequested: { icon: 'swap-horizontal', tone: 'ask', title: 'events_change' },
  cancelRequested: { icon: 'alert', tone: 'ask', title: 'events_cancelAsk' },
  changeWithdrawn: { icon: 'arrow-undo', tone: 'quiet', title: 'events_changeWithdrawn' },
  changeApproved: { icon: 'checkmark', tone: 'yes', title: 'events_changeApproved' },
  changeDeclined: { icon: 'close', tone: 'no', title: 'events_changeDeclined' },
};

const SCHEDULE_LOOKS: Record<ScheduleEvent['action'], Look> = {
  asked: { icon: 'calendar-outline', tone: 'ask', title: 'events_workAsked' },
  approved: { icon: 'checkmark', tone: 'yes', title: 'events_workApproved' },
  declined: { icon: 'close', tone: 'no', title: 'events_workDeclined' },
  withdrawn: { icon: 'arrow-undo', tone: 'quiet', title: 'events_workWithdrawn' },
  byStaff: { icon: 'calendar-outline', tone: 'quiet', title: 'events_workByStaff' },
};

function lookOf(e: FeedEvent, forInstructor: boolean): Look {
  if (e.kind === 'schedule') {
    const look = SCHEDULE_LOOKS[e.action];
    return forInstructor && e.action === 'byStaff' ? { ...look, tone: 'ask' } : look;
  }
  const look = LESSON_LOOKS[e.entry.action];
  if (e.kind === 'reservation')
    return { icon: 'hand-left', tone: 'ask', title: 'events_reservation' };
  if (e.aboutCancel && e.entry.action === 'changeDeclined')
    return { ...look, title: 'events_cancelDeclined' };
  if (e.aboutCancel && e.entry.action === 'changeWithdrawn')
    return { ...look, title: 'events_cancelWithdrawn' };
  // Booking is routine for staff; to an instructor a new lesson is news.
  if (!forInstructor && look.tone === 'new') return { ...look, tone: 'quiet' };
  // Instructors only hear about edits that moved the lesson: they have to notice those.
  if (forInstructor && e.entry.action === 'edited') return { ...look, icon: 'time', tone: 'ask' };
  return look;
}

/** Background and icon colour of the round sign. Only a lost lesson is filled with red. */
function signColors(tone: Tone, t: Theme): [string, string] {
  if (tone === 'lost') return [palette.errorInk, palette.white];
  if (tone === 'new') return [palette.lime, palette.navy];
  if (t.name === 'outdoor') {
    const fg = { no: t.danger, ask: t.warning, yes: t.success, quiet: t.textMuted }[tone];
    return [t.surfaceAlt, fg];
  }
  return (
    {
      no: ['#fde4e2', palette.errorInk],
      ask: ['#ffefc2', palette.amberInk],
      yes: ['#dcf8e6', '#0b7a3b'],
      quiet: [t.bg, t.textMuted],
    } as const
  )[tone] as [string, string];
}

/**
 * What already happened, as a quiet diary: one card per day, one short row per entry. The sign
 * on the left tells what kind it is before anything is read. Newest first, as given.
 */
export function EventFeed({
  events,
  onOpen,
  forInstructor = false,
  newSince = Infinity,
}: {
  events: FeedEvent[];
  /** Tap on a lesson's entry. Without it the rows are only for reading. */
  onOpen?: (lessonId: string) => void;
  /** The instructor's own messages: their name is left out, moved lessons stand out. */
  forInstructor?: boolean;
  /** Entries later than this (ms) are marked as new. */
  newSince?: number;
}) {
  const { t, locale } = useI18n();
  const th = useTheme();
  const today = todayISO();
  const days: { date: string; events: FeedEvent[] }[] = [];
  for (const e of events) {
    const date = toISODate(new Date(e.at));
    const last = days[days.length - 1];
    if (last?.date === date) last.events.push(e);
    else days.push({ date, events: [e] });
  }
  return days.map((d) => (
    <View key={d.date} style={{ gap: space.sm }}>
      <Txt variant="label" muted role="heading" style={styles.day}>
        {d.date === today
          ? t('calendar_today')
          : d.date === addDays(today, -1)
            ? t('day_yesterday')
            : fmtDayLong(d.date, locale)}
      </Txt>
      <Card style={{ gap: 0, paddingVertical: 0 }}>
        {d.events.map((e, i) => (
          <View key={e.key} style={i ? { borderTopWidth: 1, borderTopColor: th.line } : null}>
            <EventRow
              event={e}
              onOpen={onOpen}
              forInstructor={forInstructor}
              isNew={e.at > newSince}
            />
          </View>
        ))}
      </Card>
    </View>
  ));
}

function EventRow({
  event: e,
  onOpen,
  forInstructor,
  isNew,
}: {
  event: FeedEvent;
  onOpen?: (lessonId: string) => void;
  forInstructor: boolean;
  isNew: boolean;
}) {
  const { t, locale } = useI18n();
  const th = useTheme();
  const look = lookOf(e, forInstructor);
  const [bg, fg] = signColors(look.tone, th);
  const size = 36 * th.fontScale;
  const instructor = e.kind === 'schedule' ? e.request.instructorName : e.lesson.instructorName;
  const by = e.byName || t('audit_unknown');
  const open = onOpen && e.kind !== 'schedule' ? () => onOpen(e.lesson.id) : undefined;
  return (
    <Pressable
      disabled={!open}
      accessibilityRole={open ? 'button' : undefined}
      accessibilityHint={open ? t('events_open') : undefined}
      onPress={open}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
      <View
        aria-hidden
        style={[
          styles.sign,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
        ]}>
        <Ionicons name={look.icon} size={size / 2} color={fg} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.head}>
          <Txt
            variant="label"
            color={look.tone === 'lost' ? th.danger : undefined}
            style={{ flex: 1, fontFamily: look.tone === 'quiet' ? fonts.semibold : fonts.bold }}>
            {t(look.title)}
          </Txt>
          <Txt variant="caption" muted>
            {new Date(e.at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
          </Txt>
        </View>
        {isNew ? (
          <View style={[styles.waiting, { borderColor: th.accent, backgroundColor: th.accent }]}>
            <Txt variant="caption" color={th.onAccent} style={{ fontFamily: fonts.bold }}>
              {t('messages_new')}
            </Txt>
          </View>
        ) : null}
        {e.open ? (
          <View style={[styles.waiting, { borderColor: th.warning }]}>
            <Txt variant="caption" color={th.warning} style={{ fontFamily: fonts.bold }}>
              {t('requests_tabWaiting')}
            </Txt>
          </View>
        ) : null}
        {e.kind === 'schedule' ? (
          <>
            <ScheduleChanges request={e.request} />
            <ScheduleReasonText request={e.request} />
          </>
        ) : (
          <LessonDetails event={e} />
        )}
        <Txt variant="caption" muted>
          {t('events_by', { name: by })}
          {!forInstructor && instructor && instructor !== e.byName
            ? ` · ${t('events_scope_instructor')}: ${instructor}`
            : ''}
        </Txt>
      </View>
    </Pressable>
  );
}

/** Whose lesson and when, then what exactly was asked or changed. */
function LessonDetails({ event: e }: { event: LessonEvent }) {
  const { t, locale } = useI18n();
  const { lesson: l, entry } = e;
  const fields = entry.fields?.map((f) => t(`field_${f}`)).join(', ');
  return (
    <>
      <Txt>
        {lessonName(l) || t('noClient')}
        {'\n'}
        <Txt
          style={entry.action === 'cancelled' ? { textDecorationLine: 'line-through' } : undefined}>
          {fmtDays(l.date, l.date, locale)}, {fmtRange(l.startMin, l.durationMin)}
        </Txt>
        {e.seriesCount ? ` · ${t('events_series', { n: e.seriesCount })}` : ''}
      </Txt>
      {fields ? <Txt variant="caption">{t('events_fields', { fields })}</Txt> : null}
      {entry.reason ? <Txt variant="label">{t(`cancel_${entry.reason}`)}</Txt> : null}
      {entry.note ? <Txt muted>“{entry.note}”</Txt> : null}
      {entry.from && entry.to ? (
        <Txt variant="label">
          {sizeText(entry.from, t)} → {sizeText(entry.to, t)}
        </Txt>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  day: { paddingHorizontal: space.xs, textTransform: 'capitalize' },
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.md },
  sign: { alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  waiting: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 8,
    marginVertical: 2,
  },
});

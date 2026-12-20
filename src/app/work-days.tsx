import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { FormFooter } from '@/components/form';
import { BookedOutside, ScheduleChanges, ScheduleReasonText } from '@/components/schedule-request';
import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, Txt } from '@/components/ui';
import { WorkCalendar } from '@/components/work-calendar';
import { useI18n } from '@/i18n';
import {
  answerScheduleRequest,
  requestScheduleChange,
  saveMonthSchedule,
  setScheduleByStaff,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { slotStarts } from '@/lib/availability';
import {
  useInstructorLessons,
  useMonthSchedule,
  useScheduleRequestsOf,
  useScheduleSettings,
  useStaff,
} from '@/lib/hooks';
import { datesBetween, fmtMonth, fmtTime, fromISODate, monthRange, todayISO } from '@/lib/time';
import { fullName, type UserProfile } from '@/lib/types';
import {
  fmtDays,
  monthOf,
  sameWork,
  SCHEDULE_REASONS,
  workFromSlots,
  workOn,
  worksAt,
  workText,
  type DayWork,
  type ScheduleReason,
  type ScheduleRequest,
  type WorkDays,
} from '@/lib/work-schedule';
import { space, useTheme } from '@/theme';

const isWeekend = (d: string) => [0, 6].includes(fromISODate(d).getDay());

/**
 * `/work-days?date=…`: the instructor's work days, month by month. A month they haven't
 * saved yet is picked freely. A saved one is changed through a request with a reason, which
 * staff approves in Requests.
 * `&instructor=<id>`: staff fills in or changes that instructor's days, without a request.
 */
export default function WorkDaysScreen() {
  const { isStaff } = useAuth();
  return isStaff ? <StaffWorkDays /> : <WorkDaysForm />;
}

function StaffWorkDays() {
  const { t } = useI18n();
  const { instructor: id } = useLocalSearchParams<{ instructor?: string }>();
  const staff = useStaff();
  const instructor = staff.instructors.find((u) => u.id === id);
  if (instructor) return <WorkDaysForm instructor={instructor} />;
  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <ErrorText text={staff.error} />
      {staff.partial ? <Loading /> : <Txt muted>{t('instr_notFound')}</Txt>}
    </Screen>
  );
}

/** With `instructor` staff edits their days; without it, the signed-in instructor's own. */
function WorkDaysForm({ instructor }: { instructor?: UserProfile }) {
  const { t, locale } = useI18n();
  const th = useTheme();
  const { profile } = useAuth();
  const byStaff = !!instructor;
  const who = instructor ?? profile;
  const params = useLocalSearchParams<{ date?: string }>();
  const today = todayISO();
  const settings = useScheduleSettings();
  const [shown, setShown] = useState(params.date ?? today);
  const month = monthOf(shown);
  const { from, to } = monthRange(shown);
  const { schedule, error: loadError } = useMonthSchedule(who?.id, month);
  const requests = useScheduleRequestsOf(who?.id);
  const lessons = useInstructorLessons(who?.id, from, to);

  // Unsaved taps of every month, so looking at another month doesn't lose them.
  const [draft, setDraft] = useState<WorkDays>({});
  const [asking, setAsking] = useState(false);
  // The day whose hours are open below the calendar.
  const [day, setDay] = useState<string | null>(null);
  const [reason, setReason] = useState<ScheduleReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slots = slotStarts(settings);
  const waitingDays = useMemo(
    () =>
      new Set(
        requests.data.filter((r) => r.status === 'pending').flatMap((r) => Object.keys(r.changes)),
      ),
    [requests.data],
  );
  const active = useMemo(
    () => lessons.data.filter((l) => l.status !== 'cancelled'),
    [lessons.data],
  );
  const lessonDays = useMemo(() => new Set(active.map((l) => l.date)), [active]);

  const past = to < today;
  const first = schedule === null && !loadError;
  const editing = !past && (first || (!!schedule && (byStaff || asking)));
  const firstDay = from < today ? today : from;
  const days = datesBetween(from, to);

  const saved = (d: string) => workOn(schedule, d);
  const work = (d: string): DayWork | null =>
    (editing ? draft[d] : undefined) ?? (first && d >= firstDay ? 'off' : saved(d));
  const enabled = (d: string) => editing && d >= firstDay && !waitingDays.has(d);
  const open = days.filter(enabled);
  const changes = Object.fromEntries(
    open
      .filter((d) => draft[d] && !sameWork(draft[d], saved(d) ?? 'off'))
      .map((d) => [d, draft[d]]),
  );
  const changedDays = Object.keys(changes);
  const before = Object.fromEntries(changedDays.map((d) => [d, saved(d) ?? ('off' as const)]));
  const workDayCount = days.filter((d) => (work(d) ?? 'off') !== 'off').length;
  // Lessons left outside the hours being saved or asked for.
  const uncovered = active.filter(
    (l) =>
      l.date >= firstDay &&
      (first || changes[l.date]) &&
      !worksAt(work(l.date), l.startMin, l.durationMin),
  );

  const closeRequest = () => {
    setAsking(false);
    setDay(null);
    setReason(null);
    setNote('');
    setError(null);
  };
  const reset = () => {
    setDraft((all) =>
      Object.fromEntries(Object.entries(all).filter(([d]) => monthOf(d) !== month)),
    );
    closeRequest();
  };
  const showMonth = (d: string) => {
    setShown(d);
    closeRequest();
  };
  const setWork = (d: string, w: DayWork) => setDraft((all) => ({ ...all, [d]: w }));
  const tapDay = (d: string) => {
    setWork(d, work(d) === 'off' ? 'all' : 'off');
    setDay(d);
  };
  const pick = (which: (d: string) => boolean) => {
    setDraft((all) => ({
      ...all,
      ...Object.fromEntries(open.map((d) => [d, which(d) ? ('all' as const) : ('off' as const)])),
    }));
    setDay(null);
  };
  const toggleHour = (d: string, s: number) => {
    const now = work(d) ?? 'off';
    const on = slots.filter((x) => worksAt(now, x, settings.slotMin));
    const next = on.includes(s) ? on.filter((x) => x !== s) : [...on, s];
    setWork(d, workFromSlots(next, slots, settings.slotMin));
  };

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      after?.();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  const save = () => {
    const picked = open.filter((d) => (draft[d] ?? 'off') !== 'off').map((d) => [d, draft[d]]);
    return run(() => saveMonthSchedule(month, firstDay, Object.fromEntries(picked)), reset);
  };
  // Filling in a month with no work days at all is a choice too: off the whole month.
  const staffChanges =
    first && !changedDays.length
      ? Object.fromEntries(open.map((d) => [d, 'off' as const]))
      : changes;
  const saveAsStaff = () =>
    instructor &&
    run(async () => {
      const done = await setScheduleByStaff(
        { id: instructor.id, name: fullName(instructor) },
        { month, changes: staffChanges, before: first ? {} : before },
        note,
        first ? firstDay : null,
      );
      if (!done) throw new Error(t('work_changedMeanwhile'));
      reset();
      if (router.canGoBack()) router.back();
    });
  const send = () =>
    reason && run(() => requestScheduleChange({ month, changes, before }, reason, note), reset);

  const dayWork = day && monthOf(day) === month && enabled(day) ? (work(day) ?? 'off') : null;
  const needNote = reason === 'other';

  const footer = !editing
    ? null
    : byStaff
      ? {
          text: fmtMonth(from, locale),
          action: t('save'),
          onPress: saveAsStaff,
          disabled: !open.length || (!first && !changedDays.length),
        }
      : first
        ? {
            text: fmtMonth(from, locale),
            action: t('save'),
            onPress: save,
            disabled: !workDayCount,
          }
        : {
            // What is still missing before it can be sent.
            text: changedDays.length && !reason ? t('work_askWhy') : fmtMonth(from, locale),
            action: t('work_send'),
            onPress: send,
            disabled: !changedDays.length || !reason || (needNote && !note.trim()),
          };

  return (
    <Screen
      edges={['left', 'right', 'bottom']}
      contentStyle={{ maxWidth: 560 }}
      footer={
        footer ? (
          <>
            <ErrorText text={error} />
            <FormFooter
              {...footer}
              title={t('work_saveCount', { n: workDayCount })}
              loading={busy}
              testID="work-save"
            />
          </>
        ) : undefined
      }>
      {instructor ? <Stack.Screen options={{ title: fullName(instructor) }} /> : null}
      {past ? (
        <Txt muted>{t('work_past')}</Txt>
      ) : schedule === undefined ? null : editing ? (
        <Txt muted>{t(byStaff ? 'work_staffHint' : first ? 'work_pickHint' : 'work_askHint')}</Txt>
      ) : (
        <Txt muted>{t('work_saved')}</Txt>
      )}
      {editing && (first || byStaff) ? (
        <FourInRow
          items={[
            { label: t('work_everyDay'), onPress: () => pick(() => true) },
            { label: t('work_weekdays'), onPress: () => pick((d) => !isWeekend(d)) },
            { label: t('work_weekends'), onPress: () => pick(isWeekend) },
            { label: t('work_clear'), onPress: () => pick(() => false) },
          ]}
        />
      ) : null}

      <WorkCalendar
        month={shown}
        onMonth={showMonth}
        work={work}
        onDay={tapDay}
        enabled={enabled}
        today={today}
        changed={(d) => !first && !!changes[d]}
        waiting={(d) => waitingDays.has(d)}
        lessons={lessonDays}
      />
      <ErrorText text={loadError ?? requests.error ?? lessons.error} />
      {schedule === undefined && !loadError ? <Loading /> : null}

      {byStaff && days.some((d) => waitingDays.has(d)) ? (
        <Txt variant="label" color={th.warning}>
          {t('work_staffWaiting')}
        </Txt>
      ) : null}

      {day && dayWork ? (
        <Card style={{ gap: space.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flexShrink: 1 }}>
              <Txt variant="heading" style={{ textTransform: 'capitalize' }}>
                {fmtDays(day, day, locale)}
              </Txt>
              <Txt muted>{workText(dayWork, t)}</Txt>
            </View>
            <Chip
              label={t('work_allDay')}
              selected={dayWork === 'all'}
              onPress={() => setWork(day, dayWork === 'all' ? 'off' : 'all')}
              testID="work-all-day"
            />
          </Row>
          <FourInRow
            items={slots.map((s) => ({
              label: fmtTime(s),
              selected: worksAt(dayWork, s, settings.slotMin),
              onPress: () => toggleHour(day, s),
              testID: `work-hour-${s}`,
            }))}
          />
        </Card>
      ) : null}

      {schedule !== undefined && !past && !footer ? (
        <Txt variant="heading">{t('work_saveCount', { n: workDayCount })}</Txt>
      ) : null}
      {byStaff && editing ? <BookedOutside lessons={uncovered} /> : null}
      {!byStaff && editing && uncovered.length ? (
        <Txt variant="label" color={th.warning}>
          {t('work_lessonsOff', {
            days: [...new Set(uncovered.map((l) => fmtDays(l.date, l.date, locale)))].join('; '),
          })}
        </Txt>
      ) : null}

      {byStaff && editing ? (
        <>
          {first ? (
            workDayCount ? null : (
              <Txt variant="label" color={th.warning}>
                {t('work_staffNoDays')}
              </Txt>
            )
          ) : changedDays.length ? (
            <Card>
              <Txt variant="label">{t('work_askWhat')}</Txt>
              <ScheduleChanges request={{ changes, before }} />
            </Card>
          ) : null}
          <Field label={t('work_staffNote')} value={note} maxLength={300} onChangeText={setNote} />
          <Txt muted>{t('work_staffSaveNote')}</Txt>
        </>
      ) : null}

      {!byStaff && editing && first ? <Txt muted>{t('work_saveNote')}</Txt> : null}

      {!byStaff && schedule && !past && !asking ? (
        <Button title={t('work_ask')} kind="secondary" onPress={() => setAsking(true)} />
      ) : null}

      {!byStaff && editing && !first ? (
        <>
          {changedDays.length ? (
            <>
              <Card>
                <Txt variant="label">{t('work_askWhat')}</Txt>
                <ScheduleChanges request={{ changes, before }} />
              </Card>
              <Txt variant="label">{t('work_askWhy')}</Txt>
              <View style={{ gap: space.sm }}>
                {SCHEDULE_REASONS.map((r) => (
                  <Button
                    key={r}
                    title={t(`work_reason_${r}`)}
                    kind={r === reason ? 'primary' : 'secondary'}
                    onPress={() => setReason(r)}
                  />
                ))}
              </View>
              <Field
                label={t(needNote ? 'work_askNoteRequired' : 'work_askNote')}
                value={note}
                maxLength={300}
                onChangeText={setNote}
              />
            </>
          ) : null}
          <Button title={t('cancel')} kind="ghost" onPress={reset} />
        </>
      ) : null}

      {!editing ? <ErrorText text={error} /> : null}
      {!byStaff && !asking ? (
        <MyRequests
          requests={requests.data.filter((r) => r.status !== 'byStaff').slice(0, 5)}
          busy={busy}
          onWithdraw={(r) => run(() => answerScheduleRequest(r, 'withdrawn'))}
        />
      ) : null}
    </Screen>
  );
}

/** Buttons of one size, four in a row. */
function FourInRow({
  items,
}: {
  items: { label: string; selected?: boolean; onPress: () => void; testID?: string }[];
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -space.xs }}>
      {items.map((i) => (
        <View key={i.label} style={{ width: '25%', padding: space.xs }}>
          <Chip {...i} style={{ paddingHorizontal: 0, alignItems: 'center', borderRadius: 12 }} />
        </View>
      ))}
    </View>
  );
}

function MyRequests({
  requests,
  busy,
  onWithdraw,
}: {
  requests: ScheduleRequest[];
  busy: boolean;
  onWithdraw: (r: ScheduleRequest) => void;
}) {
  const { t } = useI18n();
  const th = useTheme();
  if (!requests.length) return null;
  const color = {
    pending: th.warning,
    approved: th.success,
    declined: th.danger,
    withdrawn: th.textMuted,
    byStaff: th.textMuted,
  };
  return (
    <>
      <Txt variant="heading">{t('work_myRequests')}</Txt>
      {requests.map((r) => (
        <Card key={r.id}>
          <Txt variant="label" color={color[r.status]}>
            {t(`work_status_${r.status}`)}
          </Txt>
          <ScheduleChanges request={r} />
          <ScheduleReasonText request={r} />
          {r.status === 'pending' ? (
            <Button
              title={t('me_changeWithdraw')}
              kind="ghost"
              disabled={busy}
              onPress={() => onWithdraw(r)}
            />
          ) : null}
        </Card>
      ))}
    </>
  );
}

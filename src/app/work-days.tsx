import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { ScheduleChanges, ScheduleReasonText } from '@/components/schedule-request';
import { Button, Card, Chip, ErrorText, Field, Loading, Row, Screen, Txt } from '@/components/ui';
import { WorkCalendar } from '@/components/work-calendar';
import { useI18n } from '@/i18n';
import { answerScheduleRequest, requestScheduleChange, saveMonthSchedule } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { slotStarts } from '@/lib/availability';
import {
  useInstructorLessons,
  useMonthSchedule,
  useScheduleRequestsOf,
  useScheduleSettings,
} from '@/lib/hooks';
import { datesBetween, fmtDayLong, fmtTime, fromISODate, monthRange, todayISO } from '@/lib/time';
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
 */
export default function WorkDaysScreen() {
  const { t, locale } = useI18n();
  const th = useTheme();
  const { profile } = useAuth();
  const params = useLocalSearchParams<{ date?: string }>();
  const today = todayISO();
  const settings = useScheduleSettings();
  const [shown, setShown] = useState(params.date ?? today);
  const month = monthOf(shown);
  const { from, to } = monthRange(shown);
  const { schedule, error: loadError } = useMonthSchedule(profile?.id, month);
  const requests = useScheduleRequestsOf(profile?.id);
  const lessons = useInstructorLessons(profile?.id, from, to);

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
  const editing = !past && (first || (!!schedule && asking));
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
  const send = () =>
    reason && run(() => requestScheduleChange({ month, changes, before }, reason, note), reset);

  const dayWork = day && monthOf(day) === month && enabled(day) ? (work(day) ?? 'off') : null;
  const needNote = reason === 'other';

  return (
    <Screen edges={['left', 'right', 'bottom']} contentStyle={{ maxWidth: 560 }}>
      {past ? (
        <Txt muted>{t('work_past')}</Txt>
      ) : schedule === undefined ? null : editing ? (
        <Txt muted>{t(first ? 'work_pickHint' : 'work_askHint')}</Txt>
      ) : (
        <Txt muted>{t('work_saved')}</Txt>
      )}
      {editing && first ? (
        <Row>
          <Chip label={t('work_everyDay')} onPress={() => pick(() => true)} />
          <Chip label={t('work_weekdays')} onPress={() => pick((d) => !isWeekend(d))} />
          <Chip label={t('work_weekends')} onPress={() => pick(isWeekend)} />
          <Chip label={t('work_clear')} onPress={() => pick(() => false)} />
        </Row>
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

      {day && dayWork ? (
        <Card>
          <Txt variant="label">{t('work_hoursOn', { day: fmtDayLong(day, locale) })}</Txt>
          <Txt muted>{workText(dayWork, t)}</Txt>
          <Row>
            <Chip
              label={t('work_allDay')}
              selected={dayWork === 'all'}
              onPress={() => setWork(day, dayWork === 'all' ? 'off' : 'all')}
            />
            {slots.map((s) => (
              <Chip
                key={s}
                label={`${fmtTime(s)}–${fmtTime(s + settings.slotMin)}`}
                selected={worksAt(dayWork, s, settings.slotMin)}
                onPress={() => toggleHour(day, s)}
              />
            ))}
          </Row>
        </Card>
      ) : null}

      {schedule !== undefined && !past ? (
        <Txt variant="heading">{t('work_saveCount', { n: workDayCount })}</Txt>
      ) : null}
      {editing && uncovered.length ? (
        <Txt variant="label" color={th.warning}>
          {t('work_lessonsOff', {
            days: [...new Set(uncovered.map((l) => fmtDays(l.date, l.date, locale)))].join('; '),
          })}
        </Txt>
      ) : null}

      {editing && first ? (
        <>
          <Txt muted>{t('work_saveNote')}</Txt>
          <ErrorText text={error} />
          <Button title={t('work_save')} onPress={save} loading={busy} disabled={!workDayCount} />
        </>
      ) : null}

      {schedule && !past && !asking ? (
        <Button title={t('work_ask')} kind="secondary" onPress={() => setAsking(true)} />
      ) : null}

      {editing && !first ? (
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
          <ErrorText text={error} />
          <Button
            title={t('work_askSend')}
            onPress={send}
            loading={busy}
            disabled={!changedDays.length || !reason || (needNote && !note.trim())}
          />
          <Button title={t('cancel')} kind="ghost" onPress={reset} />
        </>
      ) : null}

      {!editing ? <ErrorText text={error} /> : null}
      {!asking ? (
        <MyRequests
          requests={requests.data.slice(0, 5)}
          busy={busy}
          onWithdraw={(r) => run(() => answerScheduleRequest(r, 'withdrawn'))}
        />
      ) : null}
    </Screen>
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

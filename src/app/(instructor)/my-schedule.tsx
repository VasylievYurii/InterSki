import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ClientProfileInfo } from '@/components/client-profile';
import { ContactPhone } from '@/components/contact-phone';
import { loadByDay, MonthCalendar } from '@/components/month-calendar';
import { StatusBadge } from '@/components/status-badge';
import { HourlyStrip, WeatherButton } from '@/components/weather';
import { Button, Card, Chip, ErrorText, Field, Logo, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import {
  requestLessonCancel,
  requestLessonChange,
  requestSlot,
  withdrawLessonChange,
} from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { isInstructorFree, lessonConflicts, slotStarts } from '@/lib/availability';
import { useInstructorLessons, useMonthSchedule, useScheduleSettings } from '@/lib/hooks';
import { sizeText } from '@/lib/lesson-size';
import { onNotificationOpened, registerForPush } from '@/lib/notifications';
import {
  addDays,
  fmtDayLong,
  fmtMonth,
  fmtRange,
  fmtTime,
  inSeason,
  monthRange,
  nowMin,
  todayISO,
} from '@/lib/time';
import { CANCEL_REASONS, lessonInstructorIds, type CancelReason, type Lesson } from '@/lib/types';
import { monthOf, workOn, worksAt, workText, type DayWork } from '@/lib/work-schedule';
import { space, useTheme } from '@/theme';

/** An icon in the header: as tall as the other targets, narrow enough for three on a small phone. */
function HeaderIcon({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  testID: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      style={({ pressed }) => ({
        width: 52,
        minHeight: t.touch,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}>
      <Ionicons name={icon} size={28} color={t.text} />
    </Pressable>
  );
}

/**
 * Instructor's only screen. Built for outside: dark background, huge type,
 * 72 px touch targets, the next lesson at the top so a glance is enough.
 * Instructors see only their own lessons (enforced by firestore.rules).
 */
export default function MySchedule() {
  const t = useTheme();
  const { profile } = useAuth();
  const { t: tr, locale } = useI18n();
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [pushProblem, setPushProblem] = useState<string | null>(null);

  const settings = useScheduleSettings();
  // The shown month, plus the next three weeks for the "next lesson" card.
  const month = monthRange(date);
  const soon = addDays(today, 21);
  const lessons = useInstructorLessons(
    profile?.id,
    month.from < today ? month.from : today,
    month.to > soon ? month.to : soon,
  );
  const monthLessons = useMemo(
    () => lessons.data.filter((l) => l.date >= month.from && l.date <= month.to),
    [lessons.data, month.from, month.to],
  );
  const load = useMemo(() => loadByDay(monthLessons), [monthLessons]);
  const monthCount = monthLessons.filter((l) => l.status !== 'cancelled').length;

  useEffect(() => {
    registerForPush(tr).then((r) => setPushProblem(r.ok ? null : r.reason));
    return onNotificationOpened((n) => n.date && setDate(n.date));
    // Register once; a language change does not need a new push token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const next = useMemo(
    () =>
      lessons.data.find(
        (l) =>
          l.status === 'confirmed' &&
          (l.date > today || (l.date === today && l.startMin + l.durationMin > nowMin())),
      ),
    [lessons.data, today],
  );
  const dayLessons = lessons.data.filter((l) => l.date === date);
  const { schedule } = useMonthSchedule(profile?.id, monthOf(date));
  const work = workOn(schedule, date);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Logo height={30} />
        <Row style={{ gap: 0, flexWrap: 'nowrap' }}>
          <WeatherButton color={t.text} />
          <HeaderIcon
            icon="notifications-outline"
            label={tr('messages_title')}
            onPress={() => router.push('/messages')}
            testID="open-messages"
          />
          <HeaderIcon
            icon="settings-outline"
            label={tr('settings')}
            onPress={() => router.push('/settings')}
            testID="open-settings"
          />
        </Row>
      </Row>
      <Txt variant="title">{tr('me_hello', { name: profile?.firstName ?? '' })}</Txt>

      {pushProblem ? (
        <Card style={{ borderColor: t.warning }}>
          <Txt variant="label" color={t.warning}>
            {tr('me_pushOff', { reason: pushProblem })}
          </Txt>
        </Card>
      ) : null}

      {/* Hour by hour, right above the next lesson: what to dress for. */}
      <HourlyStrip hours={12} />
      {next ? <NextLesson lesson={next} /> : null}
      <WorkDaysNudge userId={profile?.id} />

      <Txt variant="label" muted>
        {tr('me_month', { n: monthCount })}
      </Txt>
      <MonthCalendar
        value={date}
        onChange={setDate}
        load={load}
        capacityMin={settings.dayEndMin - settings.dayStartMin}
        work={(d) => workOn(schedule, d)}
      />
      <Button
        title={tr('work_open')}
        kind="secondary"
        icon={<Ionicons name="calendar-outline" size={24} color={t.text} />}
        onPress={() => router.push({ pathname: '/work-days', params: { date } })}
        testID="open-work-days"
      />
      <Txt variant="heading" style={{ textTransform: 'capitalize' }}>
        {fmtDayLong(date, locale)}
      </Txt>
      {work ? <Txt muted>{tr('work_dayIs', { value: workText(work, tr) })}</Txt> : null}
      <ErrorText text={lessons.error} />

      <DayTimeline
        date={date}
        lessons={dayLessons}
        slots={slotStarts(settings)}
        slotMin={settings.slotMin}
        work={work}
      />
    </Screen>
  );
}

/** Asks for this month's work days while they aren't chosen; from the 20th, for next month's. */
function WorkDaysNudge({ userId }: { userId: string | undefined }) {
  const t = useTheme();
  const { t: tr, locale } = useI18n();
  const today = todayISO();
  const next = addDays(monthRange(today).to, 1);
  const thisMonth = useMonthSchedule(userId, monthOf(today));
  const nextMonth = useMonthSchedule(userId, monthOf(next));
  const missing = (m: typeof thisMonth) => m.schedule === null && !m.error;
  const date =
    inSeason(today) && missing(thisMonth)
      ? today
      : today.slice(8) >= '20' && inSeason(next) && missing(nextMonth)
        ? next
        : null;
  if (!date) return null;
  return (
    <Card style={{ borderColor: t.warning, borderWidth: 2 }}>
      <Txt variant="heading">{tr('work_nudge', { month: fmtMonth(date, locale) })}</Txt>
      <Txt muted>{tr('work_nudgeHint')}</Txt>
      <Button
        title={tr('work_choose')}
        onPress={() => router.push({ pathname: '/work-days', params: { date } })}
      />
    </Card>
  );
}

function NextLesson({ lesson }: { lesson: Lesson }) {
  const t = useTheme();
  const { t: tr, locale } = useI18n();
  const isToday = lesson.date === todayISO();
  return (
    <View style={[styles.next, { backgroundColor: t.accent, borderRadius: t.radius }]}>
      <Txt variant="label" color={t.onAccent}>
        {isToday ? tr('me_nextToday') : tr('me_nextOn', { date: fmtDayLong(lesson.date, locale).toUpperCase() })}
      </Txt>
      <Txt variant="hero" color={t.onAccent}>
        {fmtRange(lesson.startMin, lesson.durationMin)}
      </Txt>
      <Txt variant="title" color={t.onAccent}>
        {lesson.clientName || tr('noClient')}
      </Txt>
      <Txt variant="label" color={t.onAccent}>
        {tr(lesson.discipline)}
        {` · ${lesson.participants > 1 ? tr('people', { n: lesson.participants }) : tr('me_privateLesson')}`}
      </Txt>
      {lessonInstructorIds(lesson).length > 1 ? (
        <Txt variant="label" color={t.onAccent}>
          {tr('me_team', { names: lesson.instructorName })}
        </Txt>
      ) : null}
      <ClientProfileInfo
        level={lesson.clientLevel}
        ageGroup={lesson.clientAge}
        lang={lesson.clientLang}
        notes={lesson.clientNotes}
        color={t.onAccent}
        big
      />
      {lesson.clientPhone ? (
        <ContactPhone
          phone={lesson.clientPhone}
          whatsapp={lesson.clientWhatsApp}
          // With WhatsApp the tap offers both, so the button shows just the number.
          title={
            lesson.clientWhatsApp ? lesson.clientPhone : tr('me_call', { phone: lesson.clientPhone })
          }
          style={{ backgroundColor: t.bg, borderColor: t.bg }}
          textColor={t.text}
        />
      ) : null}
    </View>
  );
}

function DayTimeline({
  date,
  lessons,
  slots,
  slotMin,
  work,
}: {
  date: string;
  lessons: Lesson[];
  slots: number[];
  slotMin: number;
  /** The instructor's own working hours that day; null = not chosen. */
  work: DayWork | null;
}) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const { profile } = useAuth();
  const [open, setOpen] = useState<number | null>(null);
  const [duration, setDuration] = useState(slotMin);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPast = date < todayISO();

  const reserve = async (startMin: number) => {
    if (!profile) return;
    setBusy(true);
    setError(null);
    try {
      await requestSlot({ instructor: profile, date, startMin, durationMin: duration, note });
      setOpen(null);
      setNote('');
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const shown = new Set<string>();
  return (
    <View style={{ gap: space.md }}>
      {slots.map((s) => {
        const covering = lessons.find((l) => l.status !== 'cancelled' && s >= l.startMin && s < l.startMin + l.durationMin);
        if (covering) {
          if (shown.has(covering.id)) return null;
          shown.add(covering.id);
          return (
            <Card key={covering.id} style={{ borderWidth: 2, borderColor: covering.status === 'pending' ? t.warning : t.accent }}>
              <Txt variant="title">{fmtRange(covering.startMin, covering.durationMin)}</Txt>
              <StatusBadge status={covering.status} />
              <Txt variant="heading">{covering.clientName || tr('me_myReservation')}</Txt>
              <ClientProfileInfo
                level={covering.clientLevel}
                ageGroup={covering.clientAge}
                lang={covering.clientLang}
                notes={covering.clientNotes}
                big
              />
              {covering.clientPhone ? (
                <ContactPhone phone={covering.clientPhone} whatsapp={covering.clientWhatsApp} />
              ) : null}
              {lessonInstructorIds(covering).length > 1 ? (
                <Txt variant="label" muted>
                  {tr('me_team', { names: covering.instructorName })}
                </Txt>
              ) : null}
              {/* Only the lead instructor asks for changes (firestore.rules). */}
              {covering.instructorId === profile?.id ? <ChangePanel lesson={covering} dayLessons={lessons} /> : null}
            </Card>
          );
        }
        if (!worksAt(work, s, slotMin)) {
          return (
            <Txt key={s} variant="label" muted style={{ paddingHorizontal: space.md }}>
              {tr('work_slotOff', { time: fmtTime(s) })}
            </Txt>
          );
        }
        const inHours = worksAt(work, s, duration);
        const free = inHours && isInstructorFree(profile?.id ?? '', lessons, s, duration);
        return (
          <View key={s} style={[styles.free, { borderColor: t.line, borderRadius: t.radius }]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="heading" muted>
                {tr('me_free', { time: fmtTime(s) })}
              </Txt>
              {!isPast && open !== s ? (
                <Button title={tr('me_reserve')} kind="secondary" onPress={() => { setOpen(s); setDuration(slotMin); }} />
              ) : null}
            </Row>
            {open === s ? (
              <View style={{ gap: space.md }}>
                <Row>
                  {[60, 120, 180].map((d) => (
                    <Chip key={d} label={tr('hours', { n: d / 60 })} selected={d === duration} onPress={() => setDuration(d)} />
                  ))}
                </Row>
                <Field label={tr('me_note')} value={note} onChangeText={setNote} />
                <ErrorText
                  text={!inHours ? tr('me_outsideHours') : !free ? tr('me_overlap') : error}
                />
                <Button title={tr('me_send')} onPress={() => reserve(s)} loading={busy} disabled={!free} />
                <Button title={tr('cancel')} kind="ghost" onPress={() => setOpen(null)} />
              </View>
            ) : null}
          </View>
        );
      })}
      {lessons
        .filter((l) => l.status === 'cancelled')
        .map((l) => (
          <Card key={l.id} style={{ opacity: 0.7 }}>
            <Txt variant="label" style={{ textDecorationLine: 'line-through' }}>
              {fmtRange(l.startMin, l.durationMin)} · {l.clientName || tr('me_reservation')}
            </Txt>
            <StatusBadge status={l.status} />
            {l.cancelReason ? (
              <Txt muted>
                {tr('me_cancelReason', { reason: tr(`cancel_${l.cancelReason}`) })}
                {l.cancelNote ? ` · ${l.cancelNote}` : ''}
              </Txt>
            ) : null}
          </Card>
        ))}
    </View>
  );
}

const HOUR_CHOICES = [60, 120, 180, 240];

/**
 * Instructor asks to change the hours or group size of their lesson, or to cancel
 * it with a reason. The lesson stays as it is until staff approves the request.
 */
function ChangePanel({ lesson, dayLessons }: { lesson: Lesson; dayLessons: Lesson[] }) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const [mode, setMode] = useState<'closed' | 'change' | 'cancel'>('closed');
  const [duration, setDuration] = useState(lesson.durationMin);
  const [people, setPeople] = useState(lesson.participants);
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setMode('closed');
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const ask = lesson.changeRequest;
  if (ask) {
    return (
      <View style={{ gap: space.sm }}>
        <Txt variant="label" color={t.warning}>
          {ask.kind === 'cancel'
            ? tr('me_cancelPending', { reason: tr(`cancel_${ask.reason ?? 'other'}`) })
            : tr('me_changePending', {
                value: sizeText(ask, tr),
              })}
        </Txt>
        {ask.note ? <Txt muted>{ask.note}</Txt> : null}
        <ErrorText text={error} />
        <Button
          title={tr('me_changeWithdraw')}
          kind="ghost"
          loading={busy}
          onPress={() => run(() => withdrawLessonChange(lesson.id))}
        />
      </View>
    );
  }

  const back = <Button title={tr('me_back')} kind="ghost" onPress={() => setMode('closed')} />;

  if (mode === 'closed') {
    return (
      <View style={{ gap: space.sm }}>
        <Button
          title={tr('me_change')}
          kind="secondary"
          onPress={() => {
            setDuration(lesson.durationMin);
            setPeople(lesson.participants);
            setError(null);
            setMode('change');
          }}
        />
        <Button
          title={tr('me_cancelLesson')}
          kind="danger"
          onPress={() => {
            setReason(null);
            setNote('');
            setError(null);
            setMode('cancel');
          }}
        />
      </View>
    );
  }

  if (mode === 'cancel') {
    const needNote = reason === 'other';
    return (
      <View style={{ gap: space.md }}>
        <Txt variant="label">{tr('me_cancelWhy')}</Txt>
        <View style={{ gap: space.sm }}>
          {CANCEL_REASONS.map((r) => (
            <Button
              key={r}
              title={tr(`cancel_${r}`)}
              kind={r === reason ? 'primary' : 'secondary'}
              onPress={() => setReason(r)}
            />
          ))}
        </View>
        <Field
          label={needNote ? tr('me_cancelNoteRequired') : tr('me_cancelNote')}
          value={note}
          onChangeText={setNote}
        />
        <ErrorText text={error} />
        <Button
          title={tr('me_cancelSend')}
          kind="danger"
          loading={busy}
          disabled={!reason || (needNote && !note.trim())}
          onPress={() => reason && run(() => requestLessonCancel(lesson, reason, note))}
        />
        {back}
      </View>
    );
  }

  const hours = HOUR_CHOICES.includes(lesson.durationMin)
    ? HOUR_CHOICES
    : [...HOUR_CHOICES, lesson.durationMin].sort((a, b) => a - b);
  const overlapping =
    duration > lesson.durationMin ? lessonConflicts(lesson, dayLessons, duration) : [];
  const same = duration === lesson.durationMin && people === lesson.participants;
  return (
    <View style={{ gap: space.md }}>
      <Txt variant="label">{tr('me_changeHours')}</Txt>
      <Row>
        {hours.map((d) => (
          <Chip
            key={d}
            label={tr('hours', { n: d / 60 })}
            selected={d === duration}
            onPress={() => setDuration(d)}
          />
        ))}
      </Row>
      {overlapping.length ? (
        <Txt variant="label" color={t.warning}>
          {tr('me_changeOverlap', {
            value: overlapping.map((l) => fmtRange(l.startMin, l.durationMin)).join(', '),
          })}
        </Txt>
      ) : null}
      <Txt variant="label">{tr('me_changePeople')}</Txt>
      <Row style={{ alignItems: 'center' }}>
        <Button
          title="−"
          kind="secondary"
          accessibilityLabel={tr('me_fewer')}
          disabled={people <= 1}
          onPress={() => setPeople((n) => Math.max(1, n - 1))}
        />
        <Txt variant="title" style={{ minWidth: 48, textAlign: 'center' }}>
          {people}
        </Txt>
        <Button
          title="+"
          kind="secondary"
          accessibilityLabel={tr('me_more')}
          disabled={people >= 20}
          onPress={() => setPeople((n) => Math.min(20, n + 1))}
        />
      </Row>
      <ErrorText text={error} />
      <Button
        title={tr('me_changeSend')}
        loading={busy}
        disabled={same}
        onPress={() =>
          run(() => requestLessonChange(lesson, { durationMin: duration, participants: people }))
        }
      />
      {back}
    </View>
  );
}

const styles = StyleSheet.create({
  next: { padding: space.xl, gap: space.sm },
  free: { borderWidth: 1.5, borderStyle: 'dashed', padding: space.md, gap: space.md },
});

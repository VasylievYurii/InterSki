import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { ClientProfileInfo } from '@/components/client-profile';
import { DayStrip } from '@/components/day-strip';
import { StatusBadge } from '@/components/status-badge';
import { Button, Card, Chip, ErrorText, Field, Logo, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { requestSlot } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { isInstructorFree, slotStarts } from '@/lib/availability';
import { useMyLessons, useScheduleSettings } from '@/lib/hooks';
import { telHref } from '@/lib/phone';
import { onNotificationOpened, registerForPush } from '@/lib/notifications';
import { addDays, fmtDayLong, fmtRange, fmtTime, nowMin, todayISO } from '@/lib/time';
import type { Lesson } from '@/lib/types';
import { space, useTheme } from '@/theme';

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
  const lessons = useMyLessons(profile?.id, addDays(today, -1), addDays(today, 21));

  useEffect(() => {
    registerForPush(tr).then((r) => setPushProblem(r.ok ? null : r.reason));
    return onNotificationOpened((d) => d && setDate(d));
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

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Logo height={36} />
        <Button
          title={tr('settings')}
          kind="ghost"
          onPress={() => router.push('/settings')}
          style={{ paddingHorizontal: space.md }}
          testID="open-settings"
        />
      </Row>
      <Txt variant="title">{tr('me_hello', { name: profile?.firstName ?? '' })}</Txt>

      {pushProblem ? (
        <Card style={{ borderColor: t.warning }}>
          <Txt variant="label" color={t.warning}>
            {tr('me_pushOff', { reason: pushProblem })}
          </Txt>
        </Card>
      ) : null}

      {next ? <NextLesson lesson={next} /> : null}

      <DayStrip value={date} onChange={setDate} />
      <Txt variant="heading" style={{ textTransform: 'capitalize' }}>
        {fmtDayLong(date, locale)}
      </Txt>
      <ErrorText text={lessons.error} />

      <DayTimeline
        date={date}
        lessons={dayLessons}
        slots={slotStarts(settings)}
        slotMin={settings.slotMin}
      />
    </Screen>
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
      <ClientProfileInfo
        level={lesson.clientLevel}
        ageGroup={lesson.clientAge}
        notes={lesson.clientNotes}
        color={t.onAccent}
        big
      />
      {lesson.clientPhone ? (
        <Button
          title={tr('me_call', { phone: lesson.clientPhone })}
          onPress={() => Linking.openURL(telHref(lesson.clientPhone))}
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
}: {
  date: string;
  lessons: Lesson[];
  slots: number[];
  slotMin: number;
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
                notes={covering.clientNotes}
                big
              />
              {covering.clientPhone ? (
                <Button
                  title={covering.clientPhone}
                  kind="secondary"
                  onPress={() => Linking.openURL(telHref(covering.clientPhone))}
                />
              ) : null}
            </Card>
          );
        }
        const free = isInstructorFree(profile?.id ?? '', lessons, s, duration);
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
                <ErrorText text={!free ? tr('me_overlap') : error} />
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
          </Card>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  next: { padding: space.xl, gap: space.sm },
  free: { borderWidth: 1.5, borderStyle: 'dashed', padding: space.md, gap: space.md },
});

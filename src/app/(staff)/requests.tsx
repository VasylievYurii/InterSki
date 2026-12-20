import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LessonHistory } from '@/components/lesson-history';
import { CardGrid } from '@/components/person-card';
import { RequestCard } from '@/components/request-card';
import { BookedOutside, ScheduleChanges, ScheduleReasonText } from '@/components/schedule-request';
import { Button, Chip, Empty, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import {
  answerScheduleRequest,
  approveLessonChange,
  cancelLesson,
  confirmLesson,
  declineLessonChange,
  priceAfterChange,
  reservationPrice,
} from '@/lib/api';
import { lessonConflicts } from '@/lib/availability';
import {
  useChangeRequests,
  useInstructorLessons,
  useLessonsOnDate,
  usePendingLessons,
  usePendingScheduleRequests,
  useStaff,
} from '@/lib/hooks';
import { sizeText } from '@/lib/lesson-size';
import { fmtDayLong, fmtRange } from '@/lib/time';
import { lessonName, type Lesson, type UserProfile } from '@/lib/types';
import { worksAt, type ScheduleRequest } from '@/lib/work-schedule';
import { space, useTheme } from '@/theme';

/** Requests waiting for an answer, or the history of every request and lesson change. */
export default function Requests() {
  const { t } = useI18n();
  const [tab, setTab] = useState<'waiting' | 'history'>('waiting');
  return (
    <Screen edges={['left', 'right']}>
      <Row>
        <Chip
          label={t('requests_tabWaiting')}
          selected={tab === 'waiting'}
          onPress={() => setTab('waiting')}
        />
        <Chip
          label={t('audit_title')}
          selected={tab === 'history'}
          onPress={() => setTab('history')}
        />
      </Row>
      {tab === 'waiting' ? <WaitingRequests /> : <LessonHistory />}
    </Screen>
  );
}

/**
 * Everything instructors asked for: slots they reserved for themselves, and changes
 * to the hours or group size of their lessons. Nothing is final until staff acts.
 */
function WaitingRequests() {
  const { t } = useI18n();
  const pending = usePendingLessons();
  const changes = useChangeRequests();
  const schedules = usePendingScheduleRequests();
  const staff = useStaff();
  const person = (id: string | null) => staff.data.find((u) => u.id === id);
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<unknown>) => fn().catch((e) => setError(String(e)));
  const loading = pending.loading || changes.loading || schedules.loading;

  // One list, the soonest lesson first: that is the one that can't wait.
  const cards = [
    ...pending.data.map((l) => ({
      date: l.date,
      startMin: l.startMin,
      card: <ReservationCard key={l.id} lesson={l} instructor={person(l.instructorId)} run={run} />,
    })),
    ...changes.data.map((l) => ({
      date: l.date,
      startMin: l.startMin,
      card: (
        <ChangeRequestCard key={l.id} lesson={l} instructor={person(l.instructorId)} run={run} />
      ),
    })),
    ...schedules.data.map((r) => ({
      date: Object.keys(r.changes).sort()[0],
      startMin: 0,
      card: (
        <ScheduleRequestCard
          key={r.id}
          request={r}
          instructor={person(r.instructorId)}
          onAnswer={(status) => run(() => answerScheduleRequest(r, status))}
        />
      ),
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin);

  return (
    <>
      <ErrorText text={error ?? pending.error ?? changes.error ?? schedules.error} />
      {!cards.length && !loading ? (
        <Empty icon="checkmark-done" title={t('requests_emptyTitle')} text={t('requests_empty')} />
      ) : null}
      <CardGrid>{cards.map((c) => c.card)}</CardGrid>
    </>
  );
}

/** Time an instructor reserved. Staff sees the list price and can change it before confirming. */
function ReservationCard({
  lesson: l,
  instructor,
  run,
}: {
  lesson: Lesson;
  instructor: UserProfile | undefined;
  run: (fn: () => Promise<unknown>) => void;
}) {
  const { t, locale } = useI18n();
  const [typed, setTyped] = useState<string | null>(null);
  const price = typed ?? String(reservationPrice(l));
  return (
    <RequestCard
      kind="reservation"
      date={l.date}
      when={`${fmtDayLong(l.date, locale)}, ${fmtRange(l.startMin, l.durationMin)}`}
      askedAt={l.createdAt}
      name={l.instructorName}
      instructor={instructor}>
      {l.clientName ? <Txt muted>{t('requests_note', { note: l.clientName })}</Txt> : null}
      <Field
        label={t('book_price')}
        value={price}
        keyboardType="number-pad"
        maxLength={6}
        onChangeText={(v) => setTyped(v.replace(/\D/g, ''))}
        testID={`reservation-price-${l.id}`}
      />
      <Row>
        <Button
          style={styles.answer}
          title={t('requests_confirm')}
          disabled={price === ''}
          onPress={() => run(() => confirmLesson(l, Number(price)))}
        />
        <Button
          style={styles.answer}
          title={t('requests_decline')}
          kind="danger"
          onPress={() => run(() => cancelLesson(l.id, 'declined'))}
        />
      </Row>
    </RequestCard>
  );
}

/** With the lessons a longer one would run into, so staff can move them before approving. */
function ChangeRequestCard({
  lesson: l,
  instructor,
  run,
}: {
  lesson: Lesson;
  instructor: UserProfile | undefined;
  run: (fn: () => Promise<unknown>) => void;
}) {
  const { t, locale } = useI18n();
  const th = useTheme();
  const day = useLessonsOnDate(l.date);
  const ask = l.changeRequest;
  if (!ask) return null;
  const cancel = ask.kind === 'cancel';
  const price = cancel ? l.price : priceAfterChange(l, ask);
  const longer = !cancel && ask.durationMin > l.durationMin;
  const conflicts = longer ? lessonConflicts(l, day.data, ask.durationMin) : [];
  return (
    <RequestCard
      kind={cancel ? 'cancelAsk' : 'change'}
      date={l.date}
      when={`${fmtDayLong(l.date, locale)}, ${fmtRange(l.startMin, l.durationMin)}`}
      askedAt={ask.at}
      name={l.instructorName}
      instructor={instructor}>
      {lessonName(l) ? <Txt muted>{lessonName(l)}</Txt> : null}
      {cancel ? (
        <>
          <Txt variant="heading" color={th.danger}>
            {t(`cancel_${ask.reason ?? 'other'}`)}
          </Txt>
          {ask.note ? <Txt muted>“{ask.note}”</Txt> : null}
        </>
      ) : (
        <>
          <View style={[styles.change, { backgroundColor: th.bg }]}>
            <Txt muted>{t('requests_changeFrom', { value: sizeText(l, t) })}</Txt>
            <Txt variant="heading">{t('requests_changeTo', { value: sizeText(ask, t) })}</Txt>
          </View>
          {price !== l.price ? (
            <Txt muted>{t('requests_changePrice', { from: l.price, to: price })}</Txt>
          ) : null}
        </>
      )}
      {longer ? <ErrorText text={day.error} /> : null}
      {conflicts.length ? (
        <>
          <Txt variant="label" color={th.danger}>
            {t('requests_conflict')}
          </Txt>
          <Row>
            {conflicts.map((c) => (
              <Chip
                key={c.id}
                label={`${fmtRange(c.startMin, c.durationMin)} · ${lessonName(c) || t('noClient')}`}
                onPress={() => router.push({ pathname: '/book', params: { id: c.id } })}
              />
            ))}
          </Row>
        </>
      ) : null}
      <Row>
        <Button
          style={styles.answer}
          title={cancel ? t('requests_approveCancel') : t('requests_approve')}
          kind={cancel ? 'danger' : 'primary'}
          disabled={longer && day.loading}
          onPress={() => run(() => approveLessonChange(l))}
        />
        <Button
          style={styles.answer}
          title={t('requests_decline')}
          kind={cancel ? 'secondary' : 'danger'}
          onPress={() => run(() => declineLessonChange(l.id))}
        />
      </Row>
    </RequestCard>
  );
}

/** With the lessons already booked at the times the instructor wants off, so staff can move them. */
function ScheduleRequestCard({
  request: r,
  instructor,
  onAnswer,
}: {
  request: ScheduleRequest;
  instructor: UserProfile | undefined;
  onAnswer: (status: 'approved' | 'declined') => void;
}) {
  const { t } = useI18n();
  const days = Object.keys(r.changes).sort();
  const lessons = useInstructorLessons(r.instructorId, days[0], days[days.length - 1]);
  const booked = lessons.data.filter(
    (l) =>
      l.status !== 'cancelled' &&
      r.changes[l.date] &&
      !worksAt(r.changes[l.date], l.startMin, l.durationMin),
  );
  return (
    <RequestCard
      kind="schedule"
      date={days[0]}
      askedAt={r.createdAt}
      name={r.instructorName}
      instructor={instructor}>
      <ScheduleChanges request={r} />
      <ScheduleReasonText request={r} />
      <ErrorText text={lessons.error} />
      <BookedOutside lessons={booked} />
      <Txt variant="caption" muted>
        {t('work_requestsHint')}
      </Txt>
      <Row>
        <Button
          style={styles.answer}
          title={t('requests_approve')}
          onPress={() => onAnswer('approved')}
        />
        <Button
          style={styles.answer}
          title={t('requests_decline')}
          kind="danger"
          onPress={() => onAnswer('declined')}
        />
      </Row>
    </RequestCard>
  );
}

const styles = StyleSheet.create({
  change: { padding: space.md, borderRadius: 8, gap: 4 },
  // Side by side, filling the card; one under another when the words are long.
  answer: { flexGrow: 1 },
});

import { router } from 'expo-router';
import { useState } from 'react';

import { ContactPhone } from '@/components/contact-phone';
import { LessonHistory } from '@/components/lesson-history';
import { ScheduleChanges, ScheduleReasonText } from '@/components/schedule-request';
import { Button, Card, Chip, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import {
  answerScheduleRequest,
  approveLessonChange,
  cancelLesson,
  confirmLesson,
  declineLessonChange,
  priceAfterChange,
} from '@/lib/api';
import {
  useChangeRequests,
  useInstructorLessons,
  usePendingLessons,
  usePendingScheduleRequests,
  useStaff,
} from '@/lib/hooks';
import { sizeText } from '@/lib/lesson-size';
import { whatsappOf } from '@/lib/phone';
import { fmtDayLong, fmtRange } from '@/lib/time';
import type { UserProfile } from '@/lib/types';
import { fmtDays, worksAt, type ScheduleRequest } from '@/lib/work-schedule';
import { useTheme } from '@/theme';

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
  const { t, locale } = useI18n();
  const pending = usePendingLessons();
  const changes = useChangeRequests();
  const schedules = usePendingScheduleRequests();
  const staff = useStaff();
  const person = (id: string | null) => staff.data.find((u) => u.id === id);
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<unknown>) => fn().catch((e) => setError(String(e)));
  const loading = pending.loading || changes.loading || schedules.loading;
  const empty = !pending.data.length && !changes.data.length && !schedules.data.length;

  return (
    <>
      <ErrorText text={error ?? pending.error ?? changes.error ?? schedules.error} />
      {empty && !loading ? (
        <Empty icon="checkmark-done" title={t('requests_emptyTitle')} text={t('requests_empty')} />
      ) : null}

      {schedules.data.length ? (
        <>
          <Txt variant="heading">{t('work_requests')}</Txt>
          <Txt variant="caption" muted>
            {t('work_requestsHint')}
          </Txt>
        </>
      ) : null}
      {schedules.data.map((r) => (
        <ScheduleRequestCard
          key={r.id}
          request={r}
          instructor={person(r.instructorId)}
          onAnswer={(status) => run(() => answerScheduleRequest(r, status))}
        />
      ))}

      {changes.data.length ? (
        <>
          <Txt variant="heading">{t('requests_changes')}</Txt>
          <Txt variant="caption" muted>
            {t('requests_changesHint')}
          </Txt>
        </>
      ) : null}
      {changes.data.map((l) => {
        const ask = l.changeRequest!;
        const price = ask.kind === 'cancel' ? l.price : priceAfterChange(l, ask);
        return (
          <Card key={l.id}>
            <Txt variant="heading">{l.instructorName}</Txt>
            <CallInstructor user={person(l.instructorId)} />
            <Txt variant="label" style={{ textTransform: 'capitalize' }}>
              {fmtDayLong(l.date, locale)}, {fmtRange(l.startMin, l.durationMin)}
            </Txt>
            {l.clientName ? <Txt muted>{l.clientName}</Txt> : null}
            {ask.kind === 'cancel' ? (
              <>
                <Txt variant="label">
                  {t('requests_cancelAsk', { reason: t(`cancel_${ask.reason ?? 'other'}`) })}
                </Txt>
                {ask.note ? <Txt muted>{ask.note}</Txt> : null}
              </>
            ) : (
              <>
                <Txt>{t('requests_changeFrom', { value: sizeText(l, t) })}</Txt>
                <Txt variant="label">
                  {t('requests_changeTo', {
                    value: sizeText(ask, t),
                  })}
                </Txt>
                {price !== l.price ? (
                  <Txt muted>{t('requests_changePrice', { from: l.price, to: price })}</Txt>
                ) : null}
              </>
            )}
            <Row>
              <Button
                title={ask.kind === 'cancel' ? t('requests_approveCancel') : t('requests_approve')}
                kind={ask.kind === 'cancel' ? 'danger' : 'primary'}
                onPress={() => run(() => approveLessonChange(l))}
              />
              <Button
                title={t('requests_decline')}
                kind={ask.kind === 'cancel' ? 'secondary' : 'danger'}
                onPress={() => run(() => declineLessonChange(l.id))}
              />
            </Row>
          </Card>
        );
      })}

      {pending.data.length && (changes.data.length || schedules.data.length) ? (
        <Txt variant="heading">{t('requests_reservations')}</Txt>
      ) : null}
      {pending.data.length ? (
        <Txt variant="caption" muted>
          {t('requests_hint')}
        </Txt>
      ) : null}
      {pending.data.map((l) => (
        <Card key={l.id}>
          <Txt variant="heading">{l.instructorName}</Txt>
          <CallInstructor user={person(l.instructorId)} />
          <Txt variant="label" style={{ textTransform: 'capitalize' }}>
            {fmtDayLong(l.date, locale)}, {fmtRange(l.startMin, l.durationMin)}
          </Txt>
          {l.clientName ? <Txt muted>{t('requests_note', { note: l.clientName })}</Txt> : null}
          <Row>
            <Button title={t('requests_confirm')} onPress={() => run(() => confirmLesson(l.id))} />
            <Button
              title={t('requests_decline')}
              kind="danger"
              onPress={() => run(() => cancelLesson(l.id, 'declined'))}
            />
          </Row>
        </Card>
      ))}
    </>
  );
}

/** To ask for details before answering. */
function CallInstructor({ user }: { user: UserProfile | undefined }) {
  if (!user) return null;
  return <ContactPhone phone={user.phone ?? ''} whatsapp={whatsappOf(user)} kind="link" />;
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
  const { t, locale } = useI18n();
  const th = useTheme();
  const days = Object.keys(r.changes).sort();
  const lessons = useInstructorLessons(r.instructorId, days[0], days[days.length - 1]);
  const booked = lessons.data.filter(
    (l) =>
      l.status !== 'cancelled' &&
      r.changes[l.date] &&
      !worksAt(r.changes[l.date], l.startMin, l.durationMin),
  );
  return (
    <Card>
      <Txt variant="heading">{r.instructorName}</Txt>
      <CallInstructor user={instructor} />
      <ScheduleChanges request={r} />
      <ScheduleReasonText request={r} />
      <ErrorText text={lessons.error} />
      {booked.length ? (
        <>
          <Txt variant="label" color={th.danger}>
            {t('work_booked', { n: booked.length })}
          </Txt>
          <Row>
            {booked.map((l) => (
              <Chip
                key={l.id}
                label={`${fmtDays(l.date, l.date, locale)}, ${fmtRange(l.startMin, l.durationMin)} · ${l.clientName || t('noClient')}`}
                onPress={() => router.push({ pathname: '/book', params: { id: l.id } })}
              />
            ))}
          </Row>
        </>
      ) : null}
      <Row>
        <Button title={t('requests_approve')} onPress={() => onAnswer('approved')} />
        <Button title={t('requests_decline')} kind="danger" onPress={() => onAnswer('declined')} />
      </Row>
    </Card>
  );
}

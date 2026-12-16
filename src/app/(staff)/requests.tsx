import { useState } from 'react';

import { LessonHistory } from '@/components/lesson-history';
import { Button, Card, Chip, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n, type Translate } from '@/i18n';
import {
  approveLessonChange,
  cancelLesson,
  confirmLesson,
  declineLessonChange,
  priceAfterChange,
} from '@/lib/api';
import { useChangeRequests, usePendingLessons } from '@/lib/hooks';
import { fmtDayLong, fmtRange } from '@/lib/time';

const sizeText = (durationMin: number, participants: number, t: Translate) =>
  `${t('hours', { n: durationMin / 60 })} · ${t('people', { n: participants })}`;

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
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<unknown>) => fn().catch((e) => setError(String(e)));
  const loading = pending.loading || changes.loading;
  const empty = !pending.data.length && !changes.data.length;

  return (
    <>
      <ErrorText text={error ?? pending.error ?? changes.error} />
      {empty && !loading ? (
        <Empty icon="checkmark-done" title={t('requests_emptyTitle')} text={t('requests_empty')} />
      ) : null}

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
                <Txt>
                  {t('requests_changeFrom', { value: sizeText(l.durationMin, l.participants, t) })}
                </Txt>
                <Txt variant="label">
                  {t('requests_changeTo', {
                    value: sizeText(ask.durationMin, ask.participants, t),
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

      {pending.data.length && changes.data.length ? (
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

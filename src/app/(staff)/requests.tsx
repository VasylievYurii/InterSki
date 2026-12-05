import { useState } from 'react';

import { Button, Card, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { cancelLesson, confirmLesson } from '@/lib/api';
import { usePendingLessons } from '@/lib/hooks';
import { fmtDayLong, fmtRange } from '@/lib/time';

/** Slots instructors reserved for themselves. Nothing is final until staff confirms. */
export default function Requests() {
  const { t, locale } = useI18n();
  const pending = usePendingLessons();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<unknown>) => fn().catch((e) => setError(String(e)));

  return (
    <Screen edges={['left', 'right']}>
      <ErrorText text={error ?? pending.error} />
      {pending.data.length === 0 && !pending.loading ? (
        <Empty icon="checkmark-done" title={t('requests_emptyTitle')} text={t('requests_empty')} />
      ) : pending.data.length ? (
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
    </Screen>
  );
}

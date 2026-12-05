import { useState } from 'react';

import { Button, Card, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { cancelLesson, confirmLesson } from '@/lib/api';
import { usePendingLessons } from '@/lib/hooks';
import { fmtDayLong, fmtRange } from '@/lib/time';

/** Slots instructors reserved for themselves. Nothing is final until staff confirms. */
export default function Requests() {
  const pending = usePendingLessons();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<unknown>) => fn().catch((e) => setError(String(e)));

  return (
    <Screen edges={['left', 'right']}>
      <Txt muted>
        Інструктори резервують час для себе. У графіку це зʼявиться після вашого підтвердження.
      </Txt>
      <ErrorText text={error ?? pending.error} />
      {pending.data.length === 0 && !pending.loading ? <Empty text="Нових запитів немає" /> : null}
      {pending.data.map((l) => (
        <Card key={l.id}>
          <Txt variant="heading">{l.instructorName}</Txt>
          <Txt variant="label" style={{ textTransform: 'capitalize' }}>
            {fmtDayLong(l.date)}, {fmtRange(l.startMin, l.durationMin)}
          </Txt>
          {l.clientName ? <Txt muted>Примітка: {l.clientName}</Txt> : null}
          <Row>
            <Button title="Підтвердити" onPress={() => run(() => confirmLesson(l.id))} />
            <Button title="Відхилити" kind="danger" onPress={() => run(() => cancelLesson(l.id))} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

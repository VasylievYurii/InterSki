import { useMemo, useState } from 'react';

import { Button, Card, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useLessonsBetween, useStaff } from '@/lib/hooks';
import { addDays, fmtHours, fmtMonth, monthRange, todayISO } from '@/lib/time';
import { fullName } from '@/lib/types';

/**
 * Counts confirmed lessons up to today (past = worked).
 * Instructor pay = worked hours × their hourly rate.
 */
export default function Stats() {
  const [anchor, setAnchor] = useState(todayISO());
  const { from, to } = monthRange(anchor);
  const lessons = useLessonsBetween(from, to);
  const staff = useStaff();
  const today = todayISO();

  const stats = useMemo(() => {
    const worked = lessons.data.filter((l) => l.status === 'confirmed' && l.date <= today);
    const byInstructor = new Map<string, { name: string; minutes: number; count: number; revenue: number }>();
    const byClient = new Map<string, { name: string; phone: string; spent: number; count: number }>();
    for (const l of worked) {
      if (l.instructorId) {
        const s = byInstructor.get(l.instructorId) ?? { name: l.instructorName, minutes: 0, count: 0, revenue: 0 };
        s.minutes += l.durationMin;
        s.count += 1;
        s.revenue += l.price;
        byInstructor.set(l.instructorId, s);
      }
      if (l.clientId) {
        const c = byClient.get(l.clientId) ?? { name: l.clientName, phone: l.clientPhone, spent: 0, count: 0 };
        c.spent += l.price;
        c.count += 1;
        byClient.set(l.clientId, c);
      }
    }
    const rate = (id: string) => staff.data.find((u) => u.id === id)?.hourlyRate ?? 0;
    const instructors = [...byInstructor.entries()]
      .map(([id, s]) => ({ id, ...s, pay: Math.round((s.minutes / 60) * rate(id)) }))
      .sort((a, b) => b.minutes - a.minutes);
    const clients = [...byClient.entries()].map(([id, c]) => ({ id, ...c })).sort((a, b) => b.spent - a.spent);
    return {
      instructors,
      clients,
      revenue: worked.reduce((sum, l) => sum + l.price, 0),
      minutes: worked.reduce((sum, l) => sum + l.durationMin, 0),
      count: worked.length,
    };
  }, [lessons.data, staff.data, today]);

  return (
    <Screen edges={['left', 'right']}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Button title="‹" kind="secondary" onPress={() => setAnchor(addDays(from, -1))} />
        <Txt variant="title" style={{ textTransform: 'capitalize' }}>
          {fmtMonth(anchor)}
        </Txt>
        <Button title="›" kind="secondary" onPress={() => setAnchor(addDays(to, 1))} />
      </Row>
      <ErrorText text={lessons.error} />

      <Row>
        <Card style={{ flexGrow: 1 }}>
          <Txt muted>Виручка</Txt>
          <Txt variant="title">{stats.revenue} lei</Txt>
        </Card>
        <Card style={{ flexGrow: 1 }}>
          <Txt muted>Відпрацьовано</Txt>
          <Txt variant="title">{fmtHours(stats.minutes)}</Txt>
        </Card>
        <Card style={{ flexGrow: 1 }}>
          <Txt muted>Занять</Txt>
          <Txt variant="title">{stats.count}</Txt>
        </Card>
      </Row>

      <Txt variant="heading">Інструктори</Txt>
      {stats.instructors.length === 0 ? <Empty text="Немає відпрацьованих занять" /> : null}
      {stats.instructors.map((s) => (
        <Card key={s.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="label">{s.name}</Txt>
            <Txt variant="label">{s.pay} lei до виплати</Txt>
          </Row>
          <Txt muted>
            {fmtHours(s.minutes)} · {s.count} занять · принесли {s.revenue} lei
          </Txt>
        </Card>
      ))}

      <Txt variant="heading">Клієнти</Txt>
      {stats.clients.length === 0 ? <Empty text="Немає даних" /> : null}
      {stats.clients.map((c) => (
        <Card key={c.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="label">{c.name}</Txt>
            <Txt variant="label">{c.spent} lei</Txt>
          </Row>
          <Txt muted>
            {c.phone} · {c.count} занять
          </Txt>
        </Card>
      ))}
      <Txt variant="caption" muted>
        Активних інструкторів: {staff.instructors.filter((i) => i.active).map(fullName).join(', ') || '—'}
      </Txt>
    </Screen>
  );
}

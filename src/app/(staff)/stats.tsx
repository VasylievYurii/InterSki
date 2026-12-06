import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button, Card, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useLessonsBetween, useStaff } from '@/lib/hooks';
import { addDays, fmtHours, fmtMonth, monthRange, todayISO } from '@/lib/time';
import { fullName } from '@/lib/types';
import { useTheme } from '@/theme';

/**
 * Counts confirmed lessons up to today (past = worked).
 * Instructor pay = worked hours × their hourly rate.
 */
export default function Stats() {
  const { t, locale } = useI18n();
  const th = useTheme();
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
    // Each instructor gets their own percentage of the price of the lessons they taught.
    const percent = (id: string) => staff.data.find((u) => u.id === id)?.payPercent ?? 0;
    const instructors = [...byInstructor.entries()]
      .map(([id, s]) => ({ id, ...s, pay: Math.round((s.revenue * percent(id)) / 100) }))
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
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Button
          title=""
          kind="secondary"
          style={styles.navButton}
          icon={<Ionicons name="chevron-back" size={24} color={th.text} />}
          accessibilityLabel={t('calendar_prev')}
          onPress={() => setAnchor(addDays(from, -1))}
        />
        <Txt
          variant="title"
          style={{ textTransform: 'capitalize', flexShrink: 1, textAlign: 'center' }}>
          {fmtMonth(anchor, locale)}
        </Txt>
        <Button
          title=""
          kind="secondary"
          style={styles.navButton}
          icon={<Ionicons name="chevron-forward" size={24} color={th.text} />}
          accessibilityLabel={t('calendar_next')}
          onPress={() => setAnchor(addDays(to, 1))}
        />
      </Row>
      <ErrorText text={lessons.error} />

      <Row>
        <Card style={{ flexGrow: 1 }}>
          <Txt muted>{t('stats_revenue')}</Txt>
          <Txt variant="title">{stats.revenue} lei</Txt>
        </Card>
        <Card style={{ flexGrow: 1 }}>
          <Txt muted>{t('stats_worked')}</Txt>
          <Txt variant="title">{fmtHours(stats.minutes)}</Txt>
        </Card>
        <Card style={{ flexGrow: 1 }}>
          <Txt muted>{t('stats_lessons')}</Txt>
          <Txt variant="title">{stats.count}</Txt>
        </Card>
      </Row>

      <Txt variant="heading">{t('stats_instructors')}</Txt>
      {stats.instructors.length === 0 ? <Empty icon="stopwatch-outline" text={t('stats_noWorked')} /> : null}
      {stats.instructors.map((s) => (
        <Card key={s.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="label">{s.name}</Txt>
            <Txt variant="label">{t('stats_toPay', { n: s.pay })}</Txt>
          </Row>
          <Txt muted>
            {t('stats_instructorLine', { hours: fmtHours(s.minutes), count: s.count, revenue: s.revenue })}
          </Txt>
        </Card>
      ))}

      <Txt variant="heading">{t('stats_clients')}</Txt>
      {stats.clients.length === 0 ? <Empty icon="people-outline" text={t('stats_noClients')} /> : null}
      {stats.clients.map((c) => (
        <Card key={c.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="label">{c.name}</Txt>
            <Txt variant="label">{c.spent} lei</Txt>
          </Row>
          <Txt muted>
            {t('stats_clientLine', { phone: c.phone, count: c.count })}
          </Txt>
        </Card>
      ))}
      <Txt variant="caption" muted>
        {t('stats_activeInstructors', {
          names: staff.instructors.filter((i) => i.active).map(fullName).join(', ') || '—',
        })}
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Square month arrows, so the month name keeps the middle of the row.
  navButton: { width: 64, paddingHorizontal: 0 },
});

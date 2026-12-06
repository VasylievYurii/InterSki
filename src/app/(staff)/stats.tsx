import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ProfitChart } from '@/components/profit-chart';
import { Button, Card, Chip, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useLessonsBetween, useStaff } from '@/lib/hooks';
import {
  addDays,
  datesBetween,
  fmtDayLong,
  fmtHours,
  fmtMonth,
  fmtRange,
  fromISODate,
  monthRange,
  seasonRange,
  todayISO,
  toISODate,
} from '@/lib/time';
import { fullName, type Lesson, type UserProfile } from '@/lib/types';
import { useTheme } from '@/theme';

type Period = 'day' | 'month' | 'season';

/** One instructor's lessons and earnings in the shown period. */
type InstructorTotal = {
  id: string;
  name: string;
  /** Their share of each lesson's price. */
  percent: number;
  lessons: Lesson[];
  minutes: number;
  revenue: number;
  pay: number;
};

/**
 * Money and hours from confirmed lessons.
 * Day: what to hand each instructor at the end of that day, lesson by lesson.
 * Month / Season (1 Dec–30 Apr): what each instructor earned, company profit with a
 * running-total chart, and revenue per client. Counts lessons up to today (past = worked).
 * Instructor pay = their own percentage of each lesson's price (users.payPercent).
 */
export default function Stats() {
  const { t, locale } = useI18n();
  const th = useTheme();
  const today = todayISO();
  const [period, setPeriod] = useState<Period>('day');
  const [anchor, setAnchor] = useState(today);
  const season = seasonRange(anchor);
  const range = period === 'season' ? season : monthRange(anchor);
  const lessons = useLessonsBetween(range.from, range.to);
  const staff = useStaff();

  const stats = useMemo(() => {
    const worked = lessons.data.filter(
      (l) => l.status === 'confirmed' && (period === 'day' ? l.date === anchor : l.date <= today),
    );
    const instructors = totalsByInstructor(worked, staff.data);
    const byClient = new Map<
      string,
      { name: string; phone: string; spent: number; count: number }
    >();
    for (const l of worked) {
      if (!l.clientId) continue;
      const c = byClient.get(l.clientId) ?? {
        name: l.clientName,
        phone: l.clientPhone,
        spent: 0,
        count: 0,
      };
      c.spent += l.price;
      c.count += 1;
      byClient.set(l.clientId, c);
    }
    const chart =
      period === 'day' ? null : profitSeries(worked, staff.data, range.from, range.to, today);
    return {
      instructors,
      clients: [...byClient.entries()]
        .map(([id, c]) => ({ id, ...c }))
        .sort((a, b) => b.spent - a.spent),
      revenue: worked.reduce((sum, l) => sum + l.price, 0),
      minutes: worked.reduce((sum, l) => sum + l.durationMin, 0),
      count: worked.length,
      pay: instructors.reduce((sum, s) => sum + s.pay, 0),
      chart,
      // Chart only: confirmed lessons still ahead, added on top of today's total.
      forecast:
        period === 'day'
          ? null
          : forecastSeries(
              lessons.data.filter((l) => l.status === 'confirmed' && l.date > today),
              staff.data,
              range.from,
              range.to,
              today,
              chart?.at(-1)?.value ?? 0,
            ),
    };
  }, [lessons.data, staff.data, today, period, anchor, range.from, range.to]);

  const chartPoints = useMemo(
    () => (stats.chart ?? []).map((p) => ({ label: shortDate(p.date, locale), value: p.value })),
    [stats.chart, locale],
  );
  const forecastPoints = useMemo(
    () =>
      (stats.forecast?.points ?? []).map((p) => ({
        label: shortDate(p.date, locale),
        value: p.value,
      })),
    [stats.forecast, locale],
  );
  const chartTicks = useMemo(() => {
    const dates = datesBetween(range.from, range.to);
    return period === 'season'
      ? // Season: the 1st of each month.
        dates.flatMap((d, index) =>
          d.endsWith('-01')
            ? [{ index, label: fromISODate(d).toLocaleDateString(locale, { month: 'short' }) }]
            : [],
        )
      : // Month: every week.
        dates.flatMap((d, index) =>
          [1, 8, 15, 22, 29].includes(Number(d.slice(8)))
            ? [{ index, label: String(Number(d.slice(8))) }]
            : [],
        );
  }, [range.from, range.to, period, locale]);
  const chartSlots = datesBetween(range.from, range.to).length;
  const profit = stats.revenue - stats.pay;

  const shift = (n: number) => {
    if (period === 'day') return setAnchor(addDays(anchor, n));
    if (period === 'season') {
      const start = `${season.year + n}-12-01`;
      // The current season → land on today.
      return setAnchor(seasonRange(today).from === start ? today : start);
    }
    const d = fromISODate(anchor);
    const iso = toISODate(new Date(d.getFullYear(), d.getMonth() + n, 1));
    // Same month as today → land on today, so switching to Day shows today.
    setAnchor(iso.slice(0, 7) === today.slice(0, 7) ? today : iso);
  };

  return (
    <Screen edges={['left', 'right']}>
      <Row>
        <Chip label={t('stats_day')} selected={period === 'day'} onPress={() => setPeriod('day')} />
        <Chip
          label={t('stats_month')}
          selected={period === 'month'}
          onPress={() => setPeriod('month')}
        />
        <Chip
          label={t('stats_season')}
          selected={period === 'season'}
          onPress={() => setPeriod('season')}
        />
        {anchor !== today ? (
          <Chip label={t('calendar_today')} onPress={() => setAnchor(today)} />
        ) : null}
      </Row>

      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Button
          title=""
          kind="secondary"
          style={styles.navButton}
          icon={<Ionicons name="chevron-back" size={24} color={th.text} />}
          accessibilityLabel={
            period === 'day'
              ? t('stats_prevDay')
              : period === 'season'
                ? t('stats_prevSeason')
                : t('calendar_prev')
          }
          onPress={() => shift(-1)}
        />
        <Txt
          variant={period === 'day' ? 'heading' : 'title'}
          style={{ textTransform: 'capitalize', flexShrink: 1, textAlign: 'center' }}>
          {period === 'day'
            ? fmtDayLong(anchor, locale)
            : period === 'season'
              ? t('stats_seasonTitle', { from: season.year, to: String(season.year + 1).slice(2) })
              : fmtMonth(anchor, locale)}
        </Txt>
        <Button
          title=""
          kind="secondary"
          style={styles.navButton}
          icon={<Ionicons name="chevron-forward" size={24} color={th.text} />}
          accessibilityLabel={
            period === 'day'
              ? t('stats_nextDay')
              : period === 'season'
                ? t('stats_nextSeason')
                : t('calendar_next')
          }
          onPress={() => shift(1)}
        />
      </Row>
      <ErrorText text={lessons.error} />

      {period === 'day' ? (
        <Card style={{ backgroundColor: th.accent, borderColor: th.accent }}>
          <Txt variant="label" color={th.onAccent}>
            {t('stats_payDayTotal')}
          </Txt>
          <Txt variant="title" color={th.onAccent}>
            {stats.pay} lei
          </Txt>
        </Card>
      ) : null}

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

      {period !== 'day' ? (
        <>
          <Row>
            <Card style={{ flexGrow: 1 }}>
              <Txt muted>{t('stats_instructorPay')}</Txt>
              <Txt variant="title">{stats.pay} lei</Txt>
            </Card>
            <Card style={{ flexGrow: 1 }}>
              <Txt muted>{t('stats_profit')}</Txt>
              <Txt variant="title">{profit} lei</Txt>
            </Card>
          </Row>
          <Card>
            <Txt variant="heading">
              {period === 'season' ? t('stats_chartSeason') : t('stats_chartMonth')}
            </Txt>
            <Txt variant="caption" muted>
              {t('stats_chartHint')}
            </Txt>
            {chartPoints.length || forecastPoints.length > 1 ? (
              <ProfitChart
                points={chartPoints}
                forecast={forecastPoints}
                forecastFrom={stats.forecast?.from ?? 0}
                labels={{ actual: t('stats_chartActual'), forecast: t('stats_chartForecast') }}
                slots={chartSlots}
                ticks={chartTicks}
                unit="lei"
                accessibilityLabel={t('stats_chartA11y', {
                  value: chartPoints[chartPoints.length - 1]?.value ?? 0,
                  date: chartPoints[chartPoints.length - 1]?.label ?? '—',
                  forecast: forecastPoints[forecastPoints.length - 1]?.value ?? 0,
                })}
              />
            ) : (
              <Txt muted>{t('stats_chartEmpty')}</Txt>
            )}
          </Card>
        </>
      ) : null}

      <Txt variant="heading">{t('stats_instructors')}</Txt>
      {stats.instructors.length === 0 ? (
        <Empty
          icon="stopwatch-outline"
          text={period === 'day' ? t('stats_noWorkedDay') : t('stats_noWorked')}
        />
      ) : null}
      {stats.instructors.map((s) => (
        <Card key={s.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="label">{s.name}</Txt>
            <Txt variant="label">
              {period === 'day'
                ? t('stats_toPayToday', { n: s.pay })
                : period === 'season'
                  ? t('stats_earnedSeason', { n: s.pay })
                  : t('stats_earnedMonth', { n: s.pay })}
            </Txt>
          </Row>
          <Txt muted>
            {t('stats_instructorLine', {
              hours: fmtHours(s.minutes),
              count: s.lessons.length,
              revenue: s.revenue,
            })}
          </Txt>
          {period === 'day' ? (
            <View style={{ gap: 2 }}>
              {s.lessons.map((l) => (
                <Txt key={l.id} variant="caption" muted>
                  {fmtRange(l.startMin, l.durationMin)} · {l.clientName || t('noClient')} ·{' '}
                  {l.price} lei → {lessonPay(l, s.percent)} lei
                </Txt>
              ))}
            </View>
          ) : null}
        </Card>
      ))}

      {period !== 'day' ? (
        <>
          <Txt variant="heading">{t('stats_clients')}</Txt>
          {stats.clients.length === 0 ? (
            <Empty icon="people-outline" text={t('stats_noClients')} />
          ) : null}
          {stats.clients.map((c) => (
            <Card key={c.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt variant="label">{c.name}</Txt>
                <Txt variant="label">{c.spent} lei</Txt>
              </Row>
              <Txt muted>{t('stats_clientLine', { phone: c.phone, count: c.count })}</Txt>
            </Card>
          ))}
          <Txt variant="caption" muted>
            {t('stats_activeInstructors', {
              names:
                staff.instructors
                  .filter((i) => i.active)
                  .map(fullName)
                  .join(', ') || '—',
            })}
          </Txt>
        </>
      ) : null}
    </Screen>
  );
}

/** Each lesson pays the instructor their percentage of its price, rounded per lesson. */
const lessonPay = (l: Lesson, percent: number) => Math.round((l.price * percent) / 100);

/**
 * Company profit (lesson price minus the instructor's share) added up day by day,
 * from the start of the period to today or its end, whichever comes first.
 */
const shortDate = (d: string, locale: string) =>
  fromISODate(d).toLocaleDateString(locale, { day: 'numeric', month: 'short' });

/** Profit the company keeps from one lesson: its price minus the instructor's share. */
function lessonProfit(l: Lesson, staff: UserProfile[]) {
  const percent = staff.find((u) => u.id === l.instructorId)?.payPercent ?? 0;
  return l.price - (l.instructorId ? lessonPay(l, percent) : 0);
}

function profitByDay(lessons: Lesson[], staff: UserProfile[]) {
  const byDay = new Map<string, number>();
  for (const l of lessons) byDay.set(l.date, (byDay.get(l.date) ?? 0) + lessonProfit(l, staff));
  return byDay;
}

/**
 * Forecast for the chart: today's running total plus the profit of confirmed lessons
 * still ahead, day by day to the end of the period. `from` is the chart slot it starts
 * at (today, or the first day of a period that hasn't begun). Null when nothing is ahead.
 */
function forecastSeries(
  planned: Lesson[],
  staff: UserProfile[],
  from: string,
  to: string,
  today: string,
  startValue: number,
) {
  if (to <= today || !planned.length) return null;
  const start = from > today ? from : today;
  const byDay = profitByDay(planned, staff);
  let total = from > today ? 0 : startValue;
  return {
    from: datesBetween(from, start).length - 1,
    points: datesBetween(start, to).map((date) => {
      if (date > today) total += byDay.get(date) ?? 0;
      return { date, value: total };
    }),
  };
}

function profitSeries(
  lessons: Lesson[],
  staff: UserProfile[],
  from: string,
  to: string,
  today: string,
) {
  const end = to < today ? to : today;
  if (from > end) return [];
  const byDay = profitByDay(lessons, staff);
  let total = 0;
  return datesBetween(from, end).map((date) => {
    total += byDay.get(date) ?? 0;
    return { date, value: total };
  });
}

function totalsByInstructor(lessons: Lesson[], staff: UserProfile[]): InstructorTotal[] {
  const out = new Map<string, InstructorTotal>();
  for (const l of lessons) {
    if (!l.instructorId) continue;
    const percent = staff.find((u) => u.id === l.instructorId)?.payPercent ?? 0;
    const s = out.get(l.instructorId) ?? {
      id: l.instructorId,
      name: l.instructorName,
      percent,
      lessons: [],
      minutes: 0,
      revenue: 0,
      pay: 0,
    };
    s.lessons.push(l);
    s.minutes += l.durationMin;
    s.revenue += l.price;
    s.pay += lessonPay(l, percent);
    out.set(l.instructorId, s);
  }
  return [...out.values()].sort((a, b) => b.pay - a.pay || b.minutes - a.minutes);
}

const styles = StyleSheet.create({
  // Square arrows, so the date keeps the middle of the row.
  navButton: { width: 64, paddingHorizontal: 0 },
});

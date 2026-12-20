import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PeriodNav, usePeriod } from '@/components/period-chips';
import { Avatar } from '@/components/person-card';
import { ProfitChart } from '@/components/profit-chart';
import { Card, Empty, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { lessonPay, periodTicks, shortDate } from '@/lib/earnings';
import { useLessonsBetween, useStaff } from '@/lib/hooks';
import { percentOn } from '@/lib/percent';
import {
  datesBetween,
  fmtDayLong,
  fmtHours,
  fmtMonth,
  fmtRange,
  monthRange,
  seasonRange,
  todayISO,
} from '@/lib/time';
import {
  fullName,
  lessonInstructorIds,
  lessonName,
  type Lesson,
  type UserProfile,
} from '@/lib/types';
import { space, useTheme } from '@/theme';

/** One instructor's lessons and earnings in the shown period. */
type InstructorTotal = {
  id: string;
  name: string;
  person: { firstName: string; lastName: string };
  /** For their share of each lesson's price. Missing if the account is gone. */
  profile?: UserProfile;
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
 * Instructor pay = their own percentage of each lesson's price on its date (lib/percent.ts).
 * Month and Season are hidden until unlocked, see `usePeriod`.
 */
export default function Stats() {
  const { t, locale } = useI18n();
  const th = useTheme();
  const today = todayISO();
  const picker = usePeriod();
  const { period } = picker;
  const [anchor, setAnchor] = useState(today);
  const season = seasonRange(anchor);
  const range = period === 'season' ? season : monthRange(anchor);
  const lessons = useLessonsBetween(range.from, range.to);
  const staff = useStaff();

  const stats = useMemo(() => {
    const worked = lessons.data.filter(
      (l) => l.status === 'confirmed' && (period === 'day' ? l.date === anchor : l.date <= today),
    );
    const instructors = totalsByInstructor(worked, staff.everyone);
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
      period === 'day' ? null : profitSeries(worked, staff.everyone, range.from, range.to, today);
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
              staff.everyone,
              range.from,
              range.to,
              today,
              chart?.at(-1)?.value ?? 0,
            ),
    };
  }, [lessons.data, staff.everyone, today, period, anchor, range.from, range.to]);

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
  const chartTicks = useMemo(
    () => periodTicks(period, range.from, range.to, locale),
    [range.from, range.to, period, locale],
  );
  const chartSlots = datesBetween(range.from, range.to).length;
  const profit = stats.revenue - stats.pay;

  const title =
    period === 'day'
      ? fmtDayLong(anchor, locale)
      : period === 'season'
        ? t('stats_seasonTitle', { from: season.year, to: String(season.year + 1).slice(2) })
        : fmtMonth(anchor, locale);
  const facts = [
    { label: t('stats_revenue'), value: `${stats.revenue} lei` },
    ...(period === 'day' ? [] : [{ label: t('stats_instructorPay'), value: `${stats.pay} lei` }]),
    { label: t('stats_worked'), value: fmtHours(stats.minutes) },
    { label: t('stats_lessons'), value: String(stats.count) },
  ];
  const topPay = Math.max(1, ...stats.instructors.map((s) => s.pay));

  return (
    <Screen edges={['left', 'right']} contentStyle={{ maxWidth: 820 }}>
      <PeriodNav picker={picker} anchor={anchor} setAnchor={setAnchor} title={title} />
      <ErrorText text={lessons.error} />

      {/* The number this screen is opened for, and under it where it comes from. */}
      <View style={{ borderRadius: th.radius, overflow: 'hidden' }}>
        <View style={{ backgroundColor: th.accent, padding: space.lg, gap: space.xs }}>
          <Txt variant="label" color={th.onAccent}>
            {period === 'day' ? t('stats_payDayTotal') : t('stats_profit')}
          </Txt>
          <Txt variant="hero" color={th.onAccent} style={{ fontSize: 42, lineHeight: 46 }}>
            {period === 'day' ? stats.pay : profit} lei
          </Txt>
        </View>
        <View style={[styles.facts, { backgroundColor: th.primary }]}>
          {facts.map((f) => (
            <View key={f.label} style={facts.length > 3 ? styles.halfFact : styles.fact}>
              <Txt variant="caption" color={th.onPrimary} style={{ opacity: 0.75 }}>
                {f.label}
              </Txt>
              <Txt variant="heading" color={th.onPrimary}>
                {f.value}
              </Txt>
            </View>
          ))}
        </View>
      </View>

      {period !== 'day' ? (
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
      ) : null}

      {stats.instructors.length === 0 ? (
        <Empty
          icon="stopwatch-outline"
          text={period === 'day' ? t('stats_noWorkedDay') : t('stats_noWorked')}
        />
      ) : (
        <Card style={{ gap: 0, paddingBottom: space.xs }}>
          <Txt variant="heading" style={{ paddingBottom: space.md }}>
            {t('stats_instructors')}
          </Txt>
          {stats.instructors.map((s) => (
            <InstructorRow key={s.id} s={s} share={s.pay / topPay} withLessons={period === 'day'} />
          ))}
        </Card>
      )}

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

/** Amount and a bar against the best paid; tapped, where the amount comes from. */
function InstructorRow({
  s,
  share,
  withLessons,
}: {
  s: InstructorTotal;
  share: number;
  /** List the lessons too: a day has a few, a season hundreds. */
  withLessons: boolean;
}) {
  const { t } = useI18n();
  const th = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: th.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        testID={`stats-${s.id}`}
        style={({ pressed }) => [styles.person, { opacity: pressed ? 0.7 : 1 }]}>
        <Avatar person={s.person} tone="instructor" scale={0.875} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.line}>
            <Txt variant="label" style={{ flexShrink: 1 }}>
              {s.name}
            </Txt>
            <Txt variant="heading">{s.pay} lei</Txt>
          </View>
          <View style={styles.line}>
            <Txt variant="caption" muted>
              {t('stats_hoursLessons', { hours: fmtHours(s.minutes), n: s.lessons.length })}
            </Txt>
            <View style={[styles.track, { backgroundColor: th.surfaceAlt }]}>
              <View
                style={[
                  styles.bar,
                  { width: `${Math.round(share * 100)}%`, backgroundColor: th.primary },
                ]}
              />
            </View>
          </View>
        </View>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={th.textMuted}
          aria-hidden
        />
      </Pressable>
      {open ? (
        <View style={[styles.details, { backgroundColor: th.bg, borderRadius: th.radius - 4 }]}>
          {withLessons
            ? s.lessons.map((l) => (
                <View key={l.id} style={styles.line}>
                  <Txt variant="caption" style={{ flexShrink: 1 }}>
                    {fmtRange(l.startMin, l.durationMin)} · {lessonName(l) || t('noClient')}
                    <Txt variant="caption" muted>{` · ${l.price} lei`}</Txt>
                  </Txt>
                  <Txt variant="label">{lessonPay(l, percentOn(s.profile, l.date))} lei</Txt>
                </View>
              ))
            : null}
          <Txt variant="caption" muted>
            {t('stats_broughtIn', { revenue: s.revenue })}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

/** Profit the company keeps from one lesson: its price minus the instructor's share. */
function lessonProfit(l: Lesson, staff: UserProfile[]) {
  const pay = lessonInstructorIds(l).reduce((sum, id) => {
    const profile = staff.find((u) => u.id === id);
    return sum + lessonPay(l, percentOn(profile, l.date));
  }, 0);
  return l.price - pay;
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
    for (const id of lessonInstructorIds(l)) {
      const profile = staff.find((u) => u.id === id);
      const s = out.get(id) ?? {
        id,
        name: profile ? fullName(profile) : l.instructorName,
        person: profile ?? { firstName: l.instructorName, lastName: '' },
        profile,
        lessons: [],
        minutes: 0,
        revenue: 0,
        pay: 0,
      };
      s.lessons.push(l);
      s.minutes += l.durationMin;
      // A shared lesson's price counts once per instructor, split like the pay.
      s.revenue += Math.round(l.price / lessonInstructorIds(l).length);
      s.pay += lessonPay(l, percentOn(profile, l.date));
      out.set(id, s);
    }
  }
  return [...out.values()].sort((a, b) => b.pay - a.pay || b.minutes - a.minutes);
}

const styles = StyleSheet.create({
  facts: { flexDirection: 'row', flexWrap: 'wrap', padding: space.lg, rowGap: space.md },
  fact: { flex: 1, gap: 2 },
  halfFact: { width: '50%', gap: 2 },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  track: { height: 6, borderRadius: 3, flex: 1, maxWidth: 180, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  details: { padding: space.md, gap: 6, marginBottom: space.md },
});

// Shared by Statistics (staff) and My earnings (instructor Settings).
import { addDays, datesBetween, fromISODate, monthRange, seasonRange, toISODate } from '@/lib/time';
import { lessonInstructorIds, type Lesson } from '@/lib/types';

export type Period = 'day' | 'month' | 'season';

/**
 * One instructor's share of a lesson: their percentage of its price, rounded per lesson.
 * A lesson taught by several instructors splits its price between them equally.
 */
export const lessonPay = (l: Lesson, percent: number) =>
  Math.round((l.price * percent) / 100 / Math.max(1, lessonInstructorIds(l).length));

/** Date range shown for a period around `anchor`. */
export const periodRange = (period: Period, anchor: string) =>
  period === 'season'
    ? seasonRange(anchor)
    : period === 'month'
      ? monthRange(anchor)
      : { from: anchor, to: anchor };

/**
 * The anchor one period earlier (n = -1) or later (n = 1). Landing on the period
 * that holds today picks today, so switching to Day then shows today.
 */
export function shiftPeriod(period: Period, anchor: string, today: string, n: number) {
  if (period === 'day') return addDays(anchor, n);
  if (period === 'season') {
    const start = `${seasonRange(anchor).year + n}-12-01`;
    return seasonRange(today).from === start ? today : start;
  }
  const d = fromISODate(anchor);
  const iso = toISODate(new Date(d.getFullYear(), d.getMonth() + n, 1));
  return iso.slice(0, 7) === today.slice(0, 7) ? today : iso;
}

/** x-axis labels: every week for a month, the 1st of each month for a season. */
export function periodTicks(period: Period, from: string, to: string, locale: string) {
  const dates = datesBetween(from, to);
  return period === 'season'
    ? dates.flatMap((d, index) =>
        d.endsWith('-01')
          ? [{ index, label: fromISODate(d).toLocaleDateString(locale, { month: 'short' }) }]
          : [],
      )
    : dates.flatMap((d, index) =>
        [1, 8, 15, 22, 29].includes(Number(d.slice(8)))
          ? [{ index, label: String(Number(d.slice(8))) }]
          : [],
      );
}

export const shortDate = (d: string, locale: string) =>
  fromISODate(d).toLocaleDateString(locale, { day: 'numeric', month: 'short' });

/**
 * Running total of `value` per lesson, day by day from `from` to today (or `to`),
 * plus a forecast from `planned` lessons after today to the end of the period.
 */
export function runningTotals(
  worked: Lesson[],
  planned: Lesson[],
  value: (l: Lesson) => number,
  from: string,
  to: string,
  today: string,
) {
  const sum = (ls: Lesson[]) => {
    const m = new Map<string, number>();
    for (const l of ls) m.set(l.date, (m.get(l.date) ?? 0) + value(l));
    return m;
  };
  const done = sum(worked);
  const end = to < today ? to : today;
  let total = 0;
  const actual =
    from > end
      ? []
      : datesBetween(from, end).map((date) => {
          total += done.get(date) ?? 0;
          return { date, value: total };
        });
  if (to <= today || !planned.length) return { actual, forecast: null };
  const ahead = sum(planned);
  const start = from > today ? from : today;
  let f = from > today ? 0 : total;
  return {
    actual,
    forecast: {
      from: datesBetween(from, start).length - 1,
      points: datesBetween(start, to).map((date) => {
        if (date > today) f += ahead.get(date) ?? 0;
        return { date, value: f };
      }),
    },
  };
}

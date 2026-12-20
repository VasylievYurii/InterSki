const pad = (n: number) => String(n).padStart(2, '0');

export const toISODate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromISODate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const todayISO = () => toISODate(new Date());

export const addDays = (s: string, n: number) => {
  const d = fromISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
};

/** Whole days from today: 0 = today, 1 = tomorrow, negative = past. */
export const daysUntil = (s: string) =>
  Math.round((fromISODate(s).getTime() - fromISODate(todayISO()).getTime()) / 86_400_000);

export const fmtTime = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

export const fmtRange = (startMin: number, durationMin: number) =>
  `${fmtTime(startMin)}–${fmtTime(startMin + durationMin)}`;

// `locale` comes from useI18n().locale.
export const fmtDayLong = (s: string, locale: string) =>
  fromISODate(s).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });

export const fmtDayShort = (s: string, locale: string) => ({
  weekday: fromISODate(s).toLocaleDateString(locale, { weekday: 'short' }),
  day: fromISODate(s).getDate(),
});

export const fmtHours = (min: number) => {
  const h = min / 60;
  return Number.isInteger(h) ? `${h} h` : `${h.toFixed(1)} h`;
};

export const overlaps = (aStart: number, aDur: number, bStart: number, bDur: number) =>
  aStart < bStart + bDur && bStart < aStart + aDur;

export const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/** First and last day of the month containing `s`. */
export const monthRange = (s: string) => {
  const d = fromISODate(s);
  const from = new Date(d.getFullYear(), d.getMonth(), 1);
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { from: toISODate(from), to: toISODate(to) };
};

/**
 * The ski season for `s`: 1 December to 30 April. `year` is the year it starts in
 * (season 2026/27 → 2026). November already counts as the coming season; May to
 * October show the one that just ended.
 */
export const seasonRange = (s: string) => {
  const d = fromISODate(s);
  const year = d.getMonth() >= 10 ? d.getFullYear() : d.getFullYear() - 1;
  return { from: `${year}-12-01`, to: `${year + 1}-04-30`, year };
};

/** Whether the school teaches on this day (December to April). */
export const inSeason = (s: string) => {
  const { from, to } = seasonRange(s);
  return s >= from && s <= to;
};

/** Later than any lesson: the end of a date range that has none. */
export const LAST_DAY = '9999-12-31';

/** Every date from `from` to `to`, inclusive. */
export const datesBetween = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

export const fmtMonth = (s: string, locale: string) =>
  fromISODate(s).toLocaleDateString(locale, { month: 'long', year: 'numeric' });

/**
 * Days in one short line, oldest first: "23, 24 Dec", "28–31 Dec, 2 Jan". Three or more
 * days in a row become a range; the month is written once, after its last day.
 */
export const fmtDayList = (dates: string[], locale: string) => {
  const months: { name: string; runs: number[][] }[] = [];
  let prev = '';
  for (const d of [...new Set(dates)].sort()) {
    const day = fromISODate(d).getDate();
    if (d.slice(0, 7) !== prev.slice(0, 7)) {
      const name = fromISODate(d).toLocaleDateString(locale, { month: 'short' }).replace('.', '');
      months.push({ name, runs: [[day]] });
    } else {
      const { runs } = months[months.length - 1];
      if (d === addDays(prev, 1)) runs[runs.length - 1].push(day);
      else runs.push([day]);
    }
    prev = d;
  }
  return months
    .map(({ name, runs }) => {
      const days = runs.map((r) => (r.length > 2 ? `${r[0]}–${r[r.length - 1]}` : r.join(', ')));
      return `${days.join(', ')} ${name}`;
    })
    .join(', ');
};

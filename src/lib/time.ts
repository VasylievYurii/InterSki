const pad = (n: number) => String(n).padStart(2, '0');

export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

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

export const fmtMonth = (s: string, locale: string) =>
  fromISODate(s).toLocaleDateString(locale, { month: 'long', year: 'numeric' });

import type { UserProfile } from './types';

/** Instructor's share: undefined when empty, null when not 0–100, else the number ("27,5" works). */
export const parsePercent = (v: string) => {
  if (!v.trim()) return undefined;
  const n = Number(v.trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
};

type Pay = Pick<UserProfile, 'payPercent' | 'payHistory'>;

/** The instructor's share of a lesson on this date: a change doesn't touch earlier lessons. */
export const percentOn = (u: Pay | null | undefined, date: string) =>
  u?.payHistory?.find((h) => date < h.before)?.percent ?? u?.payPercent ?? 0;

/**
 * What to save when staff sets the share: the new one counts from `today` on. A share filled in
 * for the first time counts for every lesson, and a second change on one day replaces the first.
 */
export function changePercent(u: Pay, percent: number, today: string): Pay {
  const history = u.payHistory ?? [];
  if (percent === (u.payPercent ?? 0) || (!u.payPercent && !history.length)) {
    return { payPercent: percent };
  }
  const last = history.at(-1);
  const next =
    last?.before === today ? history : [...history, { before: today, percent: u.payPercent ?? 0 }];
  return {
    payPercent: percent,
    // Changed back on the same day: as if nothing happened.
    payHistory: next.at(-1)?.percent === percent ? next.slice(0, -1) : next,
  };
}

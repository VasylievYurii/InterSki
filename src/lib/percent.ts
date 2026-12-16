/** Instructor's share: undefined when empty, null when not 0–100, else the number ("27,5" works). */
export const parsePercent = (v: string) => {
  if (!v.trim()) return undefined;
  const n = Number(v.trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
};

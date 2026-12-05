/**
 * Lesson prices from interski.ro (lei per hour). Edit here when the price list changes.
 * Private: 200 lei/h for the whole lesson.
 * Group: price per person per hour, by group size.
 */
export const PRIVATE_PER_HOUR = 200;

export const GROUP_PER_PERSON_PER_HOUR: Record<number, number> = {
  2: 150,
  3: 130,
  4: 110, // 4 or more
};

export function suggestedPrice(participants: number, durationMin: number) {
  const hours = durationMin / 60;
  if (participants <= 1) return Math.round(PRIVATE_PER_HOUR * hours);
  const perPerson = GROUP_PER_PERSON_PER_HOUR[Math.min(participants, 4)];
  return Math.round(perPerson * participants * hours);
}

export const CURRENCY = 'lei';

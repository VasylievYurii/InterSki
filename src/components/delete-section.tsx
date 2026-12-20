import { ConfirmButton } from '@/components/confirm-button';
import { ErrorText, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { nowMin, todayISO } from '@/lib/time';
import type { Lesson } from '@/lib/types';
import { fmtDays } from '@/lib/work-schedule';

/** How many days the "can't delete yet" message names before it just says "…". */
const MAX_DAYS = 5;

/**
 * Deletes a client or an instructor, after a warning. Not while they have lessons ahead: those
 * would be left with nobody to teach, or to come, so staff moves or cancels them first.
 */
export function DeleteSection({
  lessons,
  title,
  question,
  yes,
  blocked,
  onDelete,
  busy,
  error,
  testID,
}: {
  /** Their lessons, from today on at least. */
  lessons: { data: Lesson[]; partial: boolean; error: string | null };
  title: string;
  question: string;
  yes: string;
  /** Why it can't be done now, given how many lessons are ahead and on which days. */
  blocked: (n: number, days: string) => string;
  onDelete: () => void;
  busy: boolean;
  error: string | null;
  testID: string;
}) {
  const { locale } = useI18n();
  const today = todayISO();
  const ahead = lessons.data.filter(
    (l) =>
      l.status !== 'cancelled' &&
      (l.date > today || (l.date === today && l.startMin + l.durationMin > nowMin())),
  );
  if (ahead.length) {
    const dates = [...new Set(ahead.map((l) => l.date))].sort();
    const days = dates.slice(0, MAX_DAYS).map((d) => fmtDays(d, d, locale));
    if (dates.length > MAX_DAYS) days.push('…');
    return <Txt muted>{blocked(ahead.length, days.join('; '))}</Txt>;
  }
  return (
    <>
      <ErrorText text={lessons.error ?? error} />
      <ConfirmButton
        title={title}
        question={question}
        yes={yes}
        onConfirm={onDelete}
        loading={busy}
        // Until all the lessons are known there is no telling whether it is safe.
        disabled={busy || lessons.partial || !!lessons.error}
        testID={testID}
      />
    </>
  );
}

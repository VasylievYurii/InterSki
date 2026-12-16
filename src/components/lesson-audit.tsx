import { View } from 'react-native';

import { Txt } from '@/components/ui';
import { useI18n, type Translate } from '@/i18n';
import { aboutCancel, lessonEntries } from '@/lib/lesson-events';
import { fullName, type Lesson, type LessonChange, type UserProfile } from '@/lib/types';
import { space, useTheme } from '@/theme';

type Stamp = { toMillis: () => number } | null | undefined;

export const formatStamp = (at: Stamp, locale: string) => {
  const ms = at?.toMillis?.();
  if (ms == null) return '';
  return new Date(ms).toLocaleString(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** Name stored on the lesson, else today's name from the team list (older lessons). */
function nameOf(
  stored: string | undefined,
  id: string | undefined,
  staff: UserProfile[],
  t: Translate,
) {
  if (stored) return stored;
  const u = id ? staff.find((s) => s.id === id) : undefined;
  return u ? fullName(u) : t('audit_unknown');
}

/** `cancelAsk`: the request this entry answers or withdraws was to cancel the lesson. */
export function describeChange(c: LessonChange, t: Translate, cancelAsk: boolean) {
  if (cancelAsk && c.action === 'changeDeclined') return t('hist_cancelDeclined');
  if (cancelAsk && c.action === 'changeWithdrawn') return t('hist_cancelWithdrawn');
  const fields = (c.fields ?? []).map((f) => t(`field_${f}`)).join(', ');
  if (c.action !== 'edited') return t(`hist_${c.action}`) + (fields ? `: ${fields}` : '');
  return fields ? t('hist_editedFields', { fields }) : t('hist_edited');
}

/**
 * Who booked a lesson and who changed it last (compact, for schedule cards),
 * or the whole history (edit screen).
 */
export function LessonAudit({
  lesson,
  staff,
  full = false,
}: {
  lesson: Lesson;
  staff: UserProfile[];
  full?: boolean;
}) {
  const th = useTheme();
  const { t, locale } = useI18n();

  if (!full) {
    const created = t('audit_created', {
      name: nameOf(lesson.createdByName, lesson.createdBy, staff, t),
    });
    const createdAt = formatStamp(lesson.createdAt, locale);
    const changed = lesson.updatedBy
      ? t('audit_changed', { name: nameOf(lesson.updatedByName, lesson.updatedBy, staff, t) })
      : null;
    const changedAt = formatStamp(lesson.updatedAt, locale);
    return (
      <View style={{ gap: 2 }}>
        <Txt variant="caption" muted>
          {createdAt ? `${created} · ${createdAt}` : created}
        </Txt>
        {changed ? (
          <Txt variant="caption" muted>
            {changedAt ? `${changed} · ${changedAt}` : changed}
          </Txt>
        ) : null}
      </View>
    );
  }

  const entries = lessonEntries(lesson);

  return (
    <View style={{ gap: space.sm }}>
      {[...entries].reverse().map((c, i) => (
        <View
          key={`${c.at?.toMillis?.() ?? i}-${i}`}
          style={{
            borderLeftWidth: 3,
            borderLeftColor: i === 0 ? th.primary : th.line,
            paddingLeft: space.sm,
          }}>
          <Txt variant="label">
            {nameOf(c.byName, c.by, staff, t)} ·{' '}
            {describeChange(c, t, aboutCancel(entries, entries.length - 1 - i))}
          </Txt>
          <Txt variant="caption" muted>
            {formatStamp(c.at, locale)}
          </Txt>
        </View>
      ))}
    </View>
  );
}

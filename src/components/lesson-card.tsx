import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { LessonAudit } from '@/components/lesson-audit';
import { Avatar, ContactButtons, PersonTags } from '@/components/person-card';
import { StatusBadge } from '@/components/status-badge';
import { Card, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { lessonPerson } from '@/lib/lesson-person';
import { fmtDayList, fmtRange } from '@/lib/time';
import { lessonInstructorIds, otherDaysTogether, type Lesson, type UserProfile } from '@/lib/types';
import { space, useTheme } from '@/theme';

/** A lesson on the staff schedule, in the look of the client cards. Tap to edit. */
export function LessonCard({
  lesson: l,
  upcoming,
  staff,
}: {
  lesson: Lesson;
  /** Lessons from today on, to name the other days with the same person. */
  upcoming: Lesson[];
  /** Adds who booked and changed it. Left out on one instructor's calendar, whose name is known. */
  staff?: UserProfile[];
}) {
  const th = useTheme();
  const { t, locale } = useI18n();
  const p = lessonPerson(l);
  const named = !!staff || lessonInstructorIds(l).length > 1;
  const others = otherDaysTogether(l, upcoming);
  const facts = [
    t(l.discipline),
    l.participants > 1 ? t('people', { n: l.participants }) : null,
    `${l.price} lei`,
    l.seriesCount ? t('series_short', { i: l.seriesIndex ?? 1, n: l.seriesCount }) : null,
  ].filter(Boolean);
  // The contact buttons sit beside the tap area: a button inside a button is invalid on the web.
  const open = {
    onPress: () => router.push({ pathname: '/book', params: { id: l.id } }),
    style: ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.6 : 1 }),
  };
  return (
    <Card style={{ gap: space.md }}>
      {/* Same action as the name below: one stop is enough for a screen reader or the keyboard. */}
      <Pressable {...open} tabIndex={-1}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="heading">{fmtRange(l.startMin, l.durationMin)}</Txt>
          <StatusBadge status={l.status} />
        </Row>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Pressable
          {...open}
          accessibilityRole="button"
          accessibilityHint={t('edit_title')}
          style={(s) => [open.style(s), { flex: 1 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Avatar person={p.name} level={p.level} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="heading">{p.who || t('noClient')}</Txt>
              {p.contact ? (
                <Txt variant="caption" muted>
                  {t('lesson_contact', { name: p.contact })}
                </Txt>
              ) : null}
              {l.clientPhone ? (
                <Txt variant="label" muted>
                  {l.clientPhone}
                </Txt>
              ) : null}
            </View>
          </View>
        </Pressable>
        <ContactButtons
          name={l.clientName}
          phone={l.clientPhone}
          whatsapp={l.clientWhatsApp ?? ''}
        />
      </View>
      <Pressable {...open} tabIndex={-1}>
        <View style={{ gap: space.sm }}>
          <PersonTags level={p.level} ageGroup={p.ageGroup} lang={p.lang} phone={l.clientPhone} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {named ? <Ionicons name="person-outline" size={18} color={th.textMuted} /> : null}
            <View style={{ flex: 1, gap: 2 }}>
              {named ? (
                <Txt variant="label" color={l.instructorName ? undefined : th.danger}>
                  {l.instructorName || t('schedule_noInstructor')}
                </Txt>
              ) : null}
              <Txt variant="caption" muted>
                {facts.join(' · ')}
              </Txt>
            </View>
          </View>
          {others.length ? (
            <Txt variant="label">
              {t('lesson_otherDays', { name: p.who, days: fmtDayList(others, locale) })}
            </Txt>
          ) : null}
          {p.notes ? <Txt variant="caption">{p.notes}</Txt> : null}
          {staff ? <LessonAudit lesson={l} staff={staff} /> : null}
        </View>
      </Pressable>
    </Card>
  );
}

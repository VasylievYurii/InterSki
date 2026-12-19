import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { LessonAudit } from '@/components/lesson-audit';
import { Avatar, ContactButtons, PersonTags } from '@/components/person-card';
import { StatusBadge } from '@/components/status-badge';
import { Card, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { fmtDayList, fmtRange } from '@/lib/time';
import { lessonWho, otherDaysTogether, type Lesson, type UserProfile } from '@/lib/types';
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
  staff: UserProfile[];
}) {
  const th = useTheme();
  const { t, locale } = useI18n();
  // Whoever comes to the lesson: the client, or the friend they booked for.
  const g = l.guest;
  const who = lessonWho(l);
  const words = who.trim().split(/\s+/);
  const level = g ? g.level : l.clientLevel;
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
            <Avatar
              person={{
                firstName: words[0] || '?',
                lastName: words.length > 1 ? words[words.length - 1] : '',
              }}
              level={level}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="heading">{who || t('noClient')}</Txt>
              {g && l.clientName ? (
                <Txt variant="caption" muted>
                  {t('lesson_contact', { name: l.clientName })}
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
          <PersonTags
            level={level}
            ageGroup={g ? g.ageGroup : l.clientAge}
            lang={g ? g.lang : l.clientLang}
            phone={l.clientPhone}
          />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Ionicons name="person-outline" size={18} color={th.textMuted} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="label" color={l.instructorName ? undefined : th.danger}>
                {l.instructorName || t('schedule_noInstructor')}
              </Txt>
              <Txt variant="caption" muted>
                {facts.join(' · ')}
              </Txt>
            </View>
          </View>
          {others.length ? (
            <Txt variant="label">
              {t('lesson_otherDays', { name: who, days: fmtDayList(others, locale) })}
            </Txt>
          ) : null}
          {/* The notes are about the client, not the friend. */}
          {!g && l.clientNotes ? <Txt variant="caption">{l.clientNotes}</Txt> : null}
          <LessonAudit lesson={l} staff={staff} />
        </View>
      </Pressable>
    </Card>
  );
}

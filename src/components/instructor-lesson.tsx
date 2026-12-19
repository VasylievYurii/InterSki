import Ionicons from '@expo/vector-icons/Ionicons';
import { Linking, View } from 'react-native';

import { Avatar, PersonTags } from '@/components/person-card';
import { Button, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { lessonPerson } from '@/lib/lesson-person';
import { telHref, whatsappHref } from '@/lib/phone';
import { fmtDayList } from '@/lib/time';
import { lessonInstructorIds, otherDaysTogether, type Lesson } from '@/lib/types';
import { space, useTheme } from '@/theme';

/**
 * Who comes to the lesson and how to reach them, for the instructor: the look of the staff cards,
 * with outdoor type and two big buttons that call or open WhatsApp in one tap.
 */
export function InstructorLessonInfo({
  lesson: l,
  upcoming,
  emptyName,
  onAccent = false,
}: {
  lesson: Lesson;
  /** Lessons from today on, to name the other days with the same person. */
  upcoming: Lesson[];
  /** Shown instead of the name when there is no client. */
  emptyName: string;
  /** On the lime "next lesson" card. */
  onAccent?: boolean;
}) {
  const t = useTheme();
  const { t: tr, locale } = useI18n();
  const p = lessonPerson(l);
  const others = otherDaysTogether(l, upcoming);
  const color = onAccent ? t.onAccent : undefined;
  const buttonStyle = [
    { flexGrow: 1, paddingHorizontal: space.md },
    onAccent ? { backgroundColor: t.bg, borderColor: t.bg } : null,
  ];
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {p.who ? <Avatar person={p.name} level={p.level} onAccent={onAccent} /> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant={onAccent ? 'title' : 'heading'} color={color}>
            {p.who || emptyName}
          </Txt>
          <Txt variant="label" color={color} muted={!onAccent}>
            {tr(l.discipline)}
            {` · ${l.participants > 1 ? tr('people', { n: l.participants }) : tr('me_privateLesson')}`}
          </Txt>
        </View>
      </View>
      <PersonTags
        level={p.level}
        ageGroup={p.ageGroup}
        lang={p.lang}
        phone={l.clientPhone}
        onAccent={onAccent}
      />
      {lessonInstructorIds(l).length > 1 ? (
        <Txt variant="label" color={color}>
          {tr('me_team', { names: l.instructorName })}
        </Txt>
      ) : null}
      {others.length ? (
        <Txt variant="label" color={color}>
          {tr('lesson_otherDays', { name: p.who, days: fmtDayList(others, locale) })}
        </Txt>
      ) : null}
      {p.notes ? <Txt color={color}>{p.notes}</Txt> : null}
      {p.contact ? (
        <Txt variant="label" color={color}>
          {tr('lesson_contact', { name: p.contact })}
        </Txt>
      ) : null}
      {l.clientPhone ? (
        <View style={{ gap: space.sm }}>
          <Txt variant="label" color={color}>
            {l.clientPhone}
          </Txt>
          {/* One under another when large system text doesn't fit. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Button
              title={tr('contact_call')}
              accessibilityLabel={`${tr('contact_call')}: ${l.clientName}`}
              kind="secondary"
              style={buttonStyle}
              textColor={onAccent ? t.text : undefined}
              icon={<Ionicons name="call" size={24} color={t.text} />}
              onPress={() => Linking.openURL(telHref(l.clientPhone))}
            />
            {l.clientWhatsApp ? (
              <Button
                title="WhatsApp"
                accessibilityLabel={`WhatsApp: ${l.clientName}`}
                kind="secondary"
                style={buttonStyle}
                textColor={onAccent ? t.text : undefined}
                icon={<Ionicons name="logo-whatsapp" size={24} color="#25d366" />}
                onPress={() => Linking.openURL(whatsappHref(l.clientWhatsApp!))}
              />
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

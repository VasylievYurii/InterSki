import { useState } from 'react';
import { View } from 'react-native';

import { Chip, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { phoneCountry } from '@/lib/phone';
import { fmtDayList } from '@/lib/time';
import {
  AGE_GROUPS,
  SKI_LEVELS,
  TEACH_LANGS,
  lessonWho,
  otherDaysTogether,
  type AgeGroup,
  type Lesson,
  type SkiLevel,
  type TeachLang,
} from '@/lib/types';
import { space } from '@/theme';

export type ClientProfile = { level: SkiLevel | null; ageGroup: AgeGroup | null };

/** Staff picks the client's level and child/adult. Tapping the selected chip clears it. */
export function ClientProfilePicker({
  value,
  onChange,
  name,
}: {
  value: ClientProfile;
  onChange: (next: ClientProfile) => void;
  /** Whose answers these are ("Maria: Level"), when the form also asks about somebody else. */
  name?: string;
}) {
  const { t } = useI18n();
  const whose = name ? `${name}: ` : '';
  return (
    <View style={{ gap: space.sm }}>
      <Txt variant="caption" muted>
        {whose + t('client_ageGroup')}
      </Txt>
      <Row>
        {AGE_GROUPS.map((a) => (
          <Chip
            key={a}
            label={t(`age_${a}`)}
            selected={value.ageGroup === a}
            onPress={() => onChange({ ...value, ageGroup: value.ageGroup === a ? null : a })}
          />
        ))}
      </Row>
      <Txt variant="caption" muted>
        {whose + t('client_level')}
      </Txt>
      <Row>
        {SKI_LEVELS.map((l) => (
          <Chip
            key={l}
            label={t(`level_${l}`)}
            selected={value.level === l}
            onPress={() => onChange({ ...value, level: value.level === l ? null : l })}
          />
        ))}
      </Row>
    </View>
  );
}

/** Asked for most often; the rest are behind "More languages". */
const COMMON_LANGS: readonly TeachLang[] = TEACH_LANGS.slice(0, 7);

/** The language to teach the client in. Tapping the selected chip clears it. */
export function ClientLanguagePicker({
  value,
  onChange,
  common = COMMON_LANGS,
  name,
}: {
  value: TeachLang | null;
  onChange: (next: TeachLang | null) => void;
  /** Languages shown without "More languages". */
  common?: readonly TeachLang[];
  /** As in ClientProfilePicker. */
  name?: string;
}) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const shown = TEACH_LANGS.filter((l) => all || common.includes(l) || l === value);
  return (
    <View style={{ gap: space.sm }}>
      <Txt variant="caption" muted>
        {(name ? `${name}: ` : '') + t('client_lang')}
      </Txt>
      <Row>
        {shown.map((l) => (
          <Chip
            key={l}
            label={t(`teach_${l}`)}
            selected={l === value}
            onPress={() => onChange(l === value ? null : l)}
            testID={`client-lang-${l}`}
          />
        ))}
        {shown.length < TEACH_LANGS.length ? (
          <Chip label={t('client_langMore')} onPress={() => setAll(true)} />
        ) : null}
      </Row>
    </View>
  );
}

/**
 * "Child · Beginner", the lesson language, the country of the phone number and the notes, as the
 * instructor and staff see them. What isn't set is left out.
 */
export function ClientProfileInfo({
  level,
  ageGroup,
  lang,
  phone,
  notes,
  color,
  big = false,
}: {
  level?: SkiLevel | null;
  ageGroup?: AgeGroup | null;
  lang?: TeachLang | null;
  phone?: string;
  notes?: string;
  color?: string;
  /** Instructor screen: label-size text, readable outdoors. */
  big?: boolean;
}) {
  const { t, lang: appLang } = useI18n();
  const country = phone ? phoneCountry(phone, appLang) : null;
  const tags = [ageGroup ? t(`age_${ageGroup}`) : null, level ? t(`level_${level}`) : null].filter(
    Boolean,
  );
  if (!tags.length && !notes && !country && !lang) return null;
  return (
    <View style={{ gap: 2 }}>
      {tags.length ? (
        <Txt variant={big ? 'heading' : 'label'} color={color}>
          {tags.join(' · ')}
        </Txt>
      ) : null}
      {lang ? (
        <Txt variant={big ? 'heading' : 'label'} color={color}>
          {t('client_langShown', { name: t(`teach_${lang}`) })}
        </Txt>
      ) : null}
      {country ? (
        <Txt variant={big ? 'label' : 'caption'} color={color} muted={!color}>
          {t('client_phoneCountry', { name: country })}
        </Txt>
      ) : null}
      {notes ? (
        <Txt variant={big ? 'body' : 'caption'} color={color} muted={!color}>
          {t('client_notesShown', { notes })}
        </Txt>
      ) : null}
    </View>
  );
}

/** ClientProfileInfo of whoever comes to the lesson: the client, or the friend they booked for. */
export function LessonPersonInfo({
  lesson: l,
  upcoming,
  color,
  big,
}: {
  lesson: Lesson;
  /** Lessons from today on, to name the other days with the same person. */
  upcoming: Lesson[];
  color?: string;
  big?: boolean;
}) {
  const { t, locale } = useI18n();
  const g = l.guest;
  const others = otherDaysTogether(l, upcoming);
  return (
    <>
      {others.length ? (
        <Txt variant="label" color={color}>
          {t('lesson_otherDays', { name: lessonWho(l), days: fmtDayList(others, locale) })}
        </Txt>
      ) : null}
      {g && l.clientName ? (
        <Txt variant={big ? 'label' : 'caption'} color={color} muted={!color}>
          {t('lesson_contact', { name: l.clientName })}
        </Txt>
      ) : null}
      <ClientProfileInfo
        level={g ? g.level : l.clientLevel}
        ageGroup={g ? g.ageGroup : l.clientAge}
        lang={g ? g.lang : l.clientLang}
        phone={l.clientPhone}
        // The notes are about the client, not the friend.
        notes={g ? undefined : l.clientNotes}
        color={color}
        big={big}
      />
    </>
  );
}

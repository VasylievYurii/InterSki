import { useState } from 'react';
import { View } from 'react-native';

import { Chip, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { phoneCountry } from '@/lib/phone';
import {
  AGE_GROUPS,
  SKI_LEVELS,
  TEACH_LANGS,
  type AgeGroup,
  type SkiLevel,
  type TeachLang,
} from '@/lib/types';
import { space } from '@/theme';

export type ClientProfile = { level: SkiLevel | null; ageGroup: AgeGroup | null };

/** Staff picks the client's level and child/adult. Tapping the selected chip clears it. */
export function ClientProfilePicker({
  value,
  onChange,
}: {
  value: ClientProfile;
  onChange: (next: ClientProfile) => void;
}) {
  const { t } = useI18n();
  return (
    <View style={{ gap: space.sm }}>
      <Txt variant="caption" muted>
        {t('client_ageGroup')}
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
        {t('client_level')}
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
}: {
  value: TeachLang | null;
  onChange: (next: TeachLang | null) => void;
  /** Languages shown without "More languages". */
  common?: readonly TeachLang[];
}) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const shown = TEACH_LANGS.filter((l) => all || common.includes(l) || l === value);
  return (
    <View style={{ gap: space.sm }}>
      <Txt variant="caption" muted>
        {t('client_lang')}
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
 * instructor and staff see them. A language that isn't set is left out, except where
 * `showMissingLang` asks for it. Renders nothing when there is nothing to show.
 */
export function ClientProfileInfo({
  level,
  ageGroup,
  lang,
  phone,
  notes,
  color,
  big = false,
  showMissingLang = false,
}: {
  level?: SkiLevel | null;
  ageGroup?: AgeGroup | null;
  lang?: TeachLang | null;
  phone?: string;
  notes?: string;
  color?: string;
  /** Instructor screen: label-size text, readable outdoors. */
  big?: boolean;
  /** Staff's lesson cards: say "not set", so that they set it before the lesson. */
  showMissingLang?: boolean;
}) {
  const { t, lang: appLang } = useI18n();
  const country = phone ? phoneCountry(phone, appLang) : null;
  const tags = [ageGroup ? t(`age_${ageGroup}`) : null, level ? t(`level_${level}`) : null].filter(
    Boolean,
  );
  // With a phone there is a client, so the language can be missing.
  const showLang = !!lang || (!!phone && showMissingLang);
  if (!tags.length && !notes && !country && !showLang) return null;
  return (
    <View style={{ gap: 2 }}>
      {tags.length ? (
        <Txt variant={big ? 'heading' : 'label'} color={color}>
          {tags.join(' · ')}
        </Txt>
      ) : null}
      {showLang ? (
        <Txt variant={big ? 'heading' : 'label'} color={color} muted={!lang && !color}>
          {t('client_langShown', { name: lang ? t(`teach_${lang}`) : t('client_langNotSet') })}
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

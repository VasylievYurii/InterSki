import { useState } from 'react';
import { View } from 'react-native';

import { Chip, Tiles, Txt } from '@/components/ui';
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
      <Tiles
        columns={2}
        options={AGE_GROUPS.map((a) => ({ value: a, label: t(`age_${a}`), testID: `age-${a}` }))}
        value={value.ageGroup}
        onChange={(ageGroup) => onChange({ ...value, ageGroup })}
      />
      <Txt variant="caption" muted>
        {whose + t('client_level')}
      </Txt>
      <Tiles
        columns={2}
        options={SKI_LEVELS.map((l) => ({
          value: l,
          label: t(`level_${l}`),
          testID: `level-${l}`,
        }))}
        value={value.level}
        onChange={(level) => onChange({ ...value, level })}
      />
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
      <Tiles
        columns={3}
        options={shown.map((l) => ({
          value: l,
          label: t(`teach_${l}`),
          testID: `client-lang-${l}`,
        }))}
        value={value}
        onChange={onChange}>
        {shown.length < TEACH_LANGS.length ? (
          <Chip
            label={t('client_langMore')}
            onPress={() => setAll(true)}
            style={{ paddingHorizontal: space.xs, alignItems: 'center', borderRadius: 12 }}
          />
        ) : null}
      </Tiles>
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

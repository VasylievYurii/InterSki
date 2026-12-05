import { View } from 'react-native';

import { Chip, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { AGE_GROUPS, SKI_LEVELS, type AgeGroup, type SkiLevel } from '@/lib/types';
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

/**
 * "Child · Beginner" and the notes, as the instructor and staff see them on a lesson.
 * Renders nothing when the client has no profile yet.
 */
export function ClientProfileInfo({
  level,
  ageGroup,
  notes,
  color,
  big = false,
}: {
  level?: SkiLevel | null;
  ageGroup?: AgeGroup | null;
  notes?: string;
  color?: string;
  /** Instructor screen: label-size text, readable outdoors. */
  big?: boolean;
}) {
  const { t } = useI18n();
  const tags = [ageGroup ? t(`age_${ageGroup}`) : null, level ? t(`level_${level}`) : null].filter(
    Boolean,
  );
  if (!tags.length && !notes) return null;
  return (
    <View style={{ gap: 2 }}>
      {tags.length ? (
        <Txt variant={big ? 'heading' : 'label'} color={color}>
          {tags.join(' · ')}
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

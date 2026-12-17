import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { Chip, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { TEACH_LANGS, type TeachLang } from '@/lib/types';
import { space, useTheme } from '@/theme';

/**
 * The languages an instructor can teach in, best first: arrows change the order, ✕ takes one
 * out, "+ Language" adds one at the end. At least one always stays.
 */
export function LanguagesField({
  value,
  onChange,
}: {
  value: TeachLang[];
  onChange: (next: TeachLang[]) => void;
}) {
  const { t } = useI18n();
  const th = useTheme();
  const [adding, setAdding] = useState(false);
  const rest = TEACH_LANGS.filter((l) => !value.includes(l));

  /** Swaps the language at `i` with the one above it. */
  const moveUp = (i: number) => {
    const next = [...value];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };

  return (
    <View style={{ gap: space.sm }}>
      <View>
        <Txt variant="label">{t('team_languages')}</Txt>
        <Txt variant="caption" muted>
          {t('team_languagesHint')}
        </Txt>
      </View>
      <View style={{ gap: space.xs, maxWidth: 420 }}>
        {value.map((l, i) => {
          const name = t(`teach_${l}`);
          return (
            <View
              key={l}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderWidth: 1,
                borderColor: th.line,
                borderRadius: th.radius,
                paddingLeft: space.md,
              }}>
              <Txt variant="label" style={{ flex: 1 }}>
                {i + 1}. {name}
              </Txt>
              <IconButton
                icon="arrow-up"
                label={t('team_langUp', { name })}
                disabled={i === 0}
                onPress={() => moveUp(i)}
                testID={`lang-up-${l}`}
              />
              <IconButton
                icon="arrow-down"
                label={t('team_langDown', { name })}
                disabled={i === value.length - 1}
                onPress={() => moveUp(i + 1)}
                testID={`lang-down-${l}`}
              />
              <IconButton
                icon="close"
                label={t('team_langRemove', { name })}
                disabled={value.length === 1}
                onPress={() => onChange(value.filter((x) => x !== l))}
                testID={`lang-remove-${l}`}
              />
            </View>
          );
        })}
      </View>
      <Row>
        {adding
          ? rest.map((l) => (
              <Chip
                key={l}
                label={t(`teach_${l}`)}
                onPress={() => {
                  onChange([...value, l]);
                  setAdding(false);
                }}
                testID={`lang-add-${l}`}
              />
            ))
          : null}
        {adding ? (
          <Chip label={t('cancel')} onPress={() => setAdding(false)} />
        ) : rest.length ? (
          <Chip label={t('team_langAdd')} onPress={() => setAdding(true)} testID="lang-add" />
        ) : null}
      </Row>
    </View>
  );
}

function IconButton({
  icon,
  label,
  disabled,
  onPress,
  testID,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  const th = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 44,
        height: th.touch,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.25 : pressed ? 0.5 : 1,
      })}>
      <Ionicons name={icon} size={20} color={th.text} />
    </Pressable>
  );
}

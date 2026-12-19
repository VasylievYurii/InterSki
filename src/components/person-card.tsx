import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps, type ReactNode } from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { phoneCountry, telHref, whatsappHref } from '@/lib/phone';
import type { AgeGroup, SkiLevel, TeachLang } from '@/lib/types';
import { fonts, palette, piste, space, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const AVATAR = 48;

/** "Maria Enache" → "ME", "Ness" → "N". */
const initials = (firstName: string, lastName = '') =>
  [firstName, lastName]
    .map((s) => Array.from(s.trim())[0] ?? '')
    .join('')
    .toUpperCase();

/**
 * A round piste sign with the person's initials. A client's has the colour of the piste for
 * their level (green, blue, red, black); the level is always written next to it too.
 */
export function Avatar({
  person,
  level,
  tone = 'client',
  online,
}: {
  person: { firstName: string; lastName: string };
  level?: SkiLevel | null;
  tone?: 'client' | 'instructor' | 'admin';
  /** Team: the dot on the edge. Leave out to show no dot. */
  online?: boolean;
}) {
  const t = useTheme();
  const [bg, fg] =
    tone === 'instructor'
      ? [palette.navy, palette.lime]
      : tone === 'admin'
        ? [palette.lime, palette.navy]
        : level
          ? [piste[level], palette.white]
          : [piste.unset, palette.navy];
  return (
    // The name is read right after it.
    <View aria-hidden style={[styles.avatar, { backgroundColor: bg }]}>
      <Txt variant="label" color={fg} style={{ fontFamily: fonts.bold, letterSpacing: 0.4 }}>
        {initials(person.firstName, person.lastName)}
      </Txt>
      {online === undefined ? null : (
        <View
          style={[
            styles.presence,
            { borderColor: t.surface, backgroundColor: online ? palette.ok : '#a9b4b3' },
          ]}
        />
      )}
    </View>
  );
}

/** One short fact: an icon or the colour of a level, and a word or two. */
export function Tag({
  label,
  icon,
  dot,
  accessibilityLabel,
}: {
  label: string;
  icon?: IconName;
  dot?: string;
  /** What the icon stands for, in words: "Lesson language: English". */
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      style={[styles.tag, { backgroundColor: t.bg }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      {icon ? <Ionicons name={icon} size={14} color={t.textMuted} /> : null}
      <Txt variant="caption" style={{ fontFamily: fonts.semibold }}>
        {label}
      </Txt>
    </View>
  );
}

/** What to know before meeting the person: level, child or adult, lesson language, phone country. */
export function PersonTags({
  level,
  ageGroup,
  lang,
  phone,
}: {
  level?: SkiLevel | null;
  ageGroup?: AgeGroup | null;
  lang?: TeachLang | null;
  phone?: string;
}) {
  const { t, lang: appLang } = useI18n();
  const country = phone ? phoneCountry(phone, appLang) : null;
  if (!level && !ageGroup && !lang && !country) return null;
  return (
    <Row style={{ gap: 6 }}>
      {level ? <Tag label={t(`level_${level}`)} dot={piste[level]} /> : null}
      {ageGroup ? <Tag label={t(`age_${ageGroup}`)} /> : null}
      {lang ? (
        <Tag
          label={t(`teach_${lang}`)}
          icon="chatbubble-ellipses-outline"
          accessibilityLabel={t('client_langShown', { name: t(`teach_${lang}`) })}
        />
      ) : null}
      {country ? (
        <Tag
          label={country}
          icon="location-outline"
          accessibilityLabel={t('client_phoneCountry', { name: country })}
        />
      ) : null}
    </Row>
  );
}

/** Round "call" and "WhatsApp" buttons. `whatsappOnly` (the owner) leaves out the call. */
export function ContactButtons({
  name,
  phone,
  whatsapp,
  whatsappOnly,
}: {
  name: string;
  phone: string;
  /** '' when there is none. */
  whatsapp: string;
  whatsappOnly?: boolean;
}) {
  const { t: tr } = useI18n();
  const t = useTheme();
  const button = (label: string, icon: IconName, colors: [string, string], url: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${name}`}
      onPress={() => Linking.openURL(url)}
      hitSlop={4}
      style={({ pressed }) => [
        styles.round,
        { backgroundColor: colors[0], opacity: pressed ? 0.6 : 1 },
      ]}>
      <Ionicons name={icon} size={20} color={colors[1]} />
    </Pressable>
  );
  return (
    <View style={styles.contacts}>
      {phone && !(whatsappOnly && whatsapp)
        ? button(tr('contact_call'), 'call', [t.primary, t.onPrimary], telHref(phone))
        : null}
      {whatsapp
        ? button('WhatsApp', 'logo-whatsapp', ['#dcf8e6', '#0b7a3b'], whatsappHref(whatsapp))
        : null}
    </View>
  );
}

/** Two cards side by side where there is room (tablet, computer), one under another on phones. */
export function CardGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

/** Width of a card in CardGrid; `wide` takes the whole row (a card opened for editing). */
export function useGridCard(wide = false): StyleProp<ViewStyle> {
  const two = useWindowDimensions().width >= 900;
  return two && !wide ? { flexBasis: '48%', flexGrow: 1, maxWidth: '50%' } : { width: '100%' };
}

const styles = StyleSheet.create({
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presence: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 28,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  contacts: { flexDirection: 'row', gap: space.sm },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});

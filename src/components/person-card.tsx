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
  onAccent = false,
  onDark = false,
  scale = 1,
}: {
  person: { firstName: string; lastName: string };
  level?: SkiLevel | null;
  tone?: 'client' | 'instructor' | 'admin';
  /** Team: the dot on the edge. Leave out to show no dot. */
  online?: boolean;
  /** On a lime card. */
  onAccent?: boolean;
  /** On the dark card of a person's page. */
  onDark?: boolean;
  /** 1 = as on the cards; less in dense lists. */
  scale?: number;
}) {
  const t = useTheme();
  const [bg, fg] =
    tone === 'instructor'
      ? [palette.navy, palette.lime]
      : tone === 'admin'
        ? [palette.lime, palette.navy]
        : level
          ? [piste[level], palette.white]
          : onAccent
            ? [palette.navy, palette.lime]
            : [piste.unset, palette.navy];
  const size = Math.round(AVATAR * t.fontScale * scale);
  // A white edge, as on the real signs: black and blue would sink into the dark theme.
  const edge = onDark || (t.name === 'outdoor' && !onAccent) ? 2 : 0;
  return (
    // The name is read right after it.
    <View
      aria-hidden
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          borderWidth: edge,
          borderColor: palette.white,
        },
      ]}>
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
  onAccent = false,
  onDark = false,
}: {
  label: string;
  icon?: IconName;
  dot?: string;
  /** What the icon stands for, in words: "Lesson language: English". */
  accessibilityLabel?: string;
  /** On a lime card: an outline instead of a fill. */
  onAccent?: boolean;
  /** On the dark card of a person's page: white on an outline. */
  onDark?: boolean;
}) {
  const t = useTheme();
  const outdoor = t.name === 'outdoor';
  const color = onAccent ? t.onAccent : onDark ? palette.white : t.text;
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.tag,
        onAccent || onDark
          ? { borderWidth: 1.5, borderColor: onDark ? 'rgba(255,255,255,0.4)' : color }
          : { backgroundColor: t.bg },
      ]}>
      {dot ? (
        <View
          style={[
            styles.dot,
            { backgroundColor: dot },
            onDark || (outdoor && !onAccent) ? styles.dotEdge : null,
          ]}
        />
      ) : null}
      {icon ? (
        <Ionicons
          name={icon}
          size={outdoor ? 18 : 14}
          color={onAccent || onDark ? color : t.textMuted}
        />
      ) : null}
      <Txt
        variant={outdoor ? 'label' : 'caption'}
        color={color}
        style={{ fontFamily: fonts.semibold }}>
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
  onAccent,
  onDark,
}: {
  level?: SkiLevel | null;
  ageGroup?: AgeGroup | null;
  lang?: TeachLang | null;
  phone?: string;
  onAccent?: boolean;
  onDark?: boolean;
}) {
  const { t, lang: appLang } = useI18n();
  const country = phone ? phoneCountry(phone, appLang) : null;
  if (!level && !ageGroup && !lang && !country) return null;
  const on = { onAccent, onDark };
  return (
    <Row style={{ gap: 6 }}>
      {level ? <Tag {...on} label={t(`level_${level}`)} dot={piste[level]} /> : null}
      {ageGroup ? <Tag {...on} label={t(`age_${ageGroup}`)} /> : null}
      {lang ? (
        <Tag
          {...on}
          label={t(`teach_${lang}`)}
          icon="chatbubble-ellipses-outline"
          accessibilityLabel={t('client_langShown', { name: t(`teach_${lang}`) })}
        />
      ) : null}
      {country ? (
        <Tag
          {...on}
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
  dotEdge: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: palette.white },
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

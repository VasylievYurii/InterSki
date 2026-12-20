import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { telHref, whatsappHref } from '@/lib/phone';
import { fonts, palette, space, useTheme } from '@/theme';

/** The dark card on top of a person's page: who it is, and how to reach them. */
export function PersonHero({
  avatar,
  name,
  lines,
  phone,
  whatsapp,
  children,
}: {
  avatar: ReactNode;
  name: string;
  /** Under the name: the phone, the email. Empty ones are left out. */
  lines: (string | null | undefined)[];
  phone: string;
  /** '' when there is none. */
  whatsapp: string;
  children?: ReactNode;
}) {
  const th = useTheme();
  const { t } = useI18n();
  return (
    <View style={[styles.box, { borderRadius: th.radius }]}>
      <View style={styles.person}>
        {avatar}
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="title" color={palette.white}>
            {name}
          </Txt>
          {lines.map((l) =>
            l ? (
              <Txt key={l} variant="label" color={palette.white} selectable style={styles.line}>
                {l}
              </Txt>
            ) : null,
          )}
        </View>
      </View>
      {children}
      {phone || whatsapp ? (
        <View style={styles.actions}>
          {phone ? (
            <Action
              icon="call"
              label={t('contact_call')}
              name={name}
              colors={[palette.lime, palette.navy]}
              url={telHref(phone)}
            />
          ) : null}
          {whatsapp ? (
            <Action
              icon="logo-whatsapp"
              label="WhatsApp"
              name={name}
              colors={['#dcf8e6', '#0b7a3b']}
              url={whatsappHref(whatsapp)}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Action({
  icon,
  label,
  name,
  colors: [bg, fg],
  url,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  name: string;
  colors: [string, string];
  url: string;
}) {
  const th = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${name}`}
      onPress={() => Linking.openURL(url)}
      style={({ pressed }) => [
        styles.action,
        {
          minHeight: th.touch,
          borderRadius: th.radius,
          backgroundColor: bg,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      <Ionicons name={icon} size={20} color={fg} />
      <Txt variant="label" color={fg} style={{ fontFamily: fonts.bold }}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Figures side by side on the dark card, under a thin line. */
export function HeroStats({ items }: { items: { label: string; value: string }[] }) {
  return (
    <View style={styles.stats}>
      {items.map((s) => (
        <View key={s.label} style={{ flex: 1 }}>
          <Txt variant="caption" color={palette.white} style={styles.line}>
            {s.label}
          </Txt>
          <Txt variant="heading" color={palette.white}>
            {s.value}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: palette.navy, padding: space.lg, gap: space.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { opacity: 0.85 },
  actions: { flexDirection: 'row', gap: space.sm, maxWidth: 560 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  stats: {
    flexDirection: 'row',
    gap: space.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: space.md,
  },
});

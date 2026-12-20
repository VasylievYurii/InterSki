import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatStamp } from '@/components/lesson-audit';
import { Avatar, ContactButtons, useGridCard } from '@/components/person-card';
import { Card, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { whatsappOf } from '@/lib/phone';
import { daysUntil } from '@/lib/time';
import type { UserProfile } from '@/lib/types';
import { fonts, palette, space } from '@/theme';

/** A colour and a sign for each kind of request, so they are told apart before reading. */
const KINDS = {
  cancelAsk: { icon: 'alert-circle', bg: palette.errorInk, fg: palette.white },
  change: { icon: 'swap-horizontal', bg: palette.amber, fg: palette.navy },
  reservation: { icon: 'hand-left', bg: palette.lime, fg: palette.navy },
  schedule: { icon: 'calendar', bg: palette.navy, fg: palette.white },
} as const satisfies Record<
  string,
  { icon: ComponentProps<typeof Ionicons>['name']; bg: string; fg: string }
>;

/** Something staff has to answer: a coloured band with what it is and how soon, then who asks. */
export function RequestCard({
  kind,
  date,
  when,
  askedAt,
  name,
  instructor,
  children,
}: {
  kind: keyof typeof KINDS;
  /** First day it is about: today and the next days are marked on the band. */
  date: string;
  when?: string;
  askedAt?: { toMillis: () => number } | null;
  name: string;
  /** To call them for details. Missing when the account is gone. */
  instructor: UserProfile | undefined;
  children: ReactNode;
}) {
  const { t, locale } = useI18n();
  const look = KINDS[kind];
  const words = name.trim().split(/\s+/);
  const asked = formatStamp(askedAt, locale);
  const n = daysUntil(date);
  const soon =
    n < 0
      ? t('day_passed')
      : n === 0
        ? t('calendar_today')
        : n === 1
          ? t('day_tomorrow')
          : n < 7
            ? t('day_in', { n })
            : null;
  return (
    <Card style={[useGridCard(), styles.card]}>
      <View style={[styles.band, { backgroundColor: look.bg }]}>
        <Ionicons name={look.icon} size={22} color={look.fg} />
        <Txt variant="label" color={look.fg} style={{ flex: 1, fontFamily: fonts.bold }}>
          {t(`events_${kind}`)}
        </Txt>
        {soon ? (
          <View style={[styles.soon, n > 1 ? null : { backgroundColor: palette.white }]}>
            <Txt
              variant="caption"
              color={n > 1 ? look.fg : palette.navy}
              style={{ fontFamily: fonts.bold }}>
              {soon}
            </Txt>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        {when ? (
          <Txt variant="heading" style={{ textTransform: 'capitalize' }}>
            {when}
          </Txt>
        ) : null}
        <View style={styles.person}>
          <Avatar
            tone="instructor"
            person={{
              firstName: words[0] || '?',
              lastName: words.length > 1 ? words[words.length - 1] : '',
            }}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label">{name}</Txt>
            {asked ? (
              <Txt variant="caption" muted>
                {t('requests_asked', { when: asked })}
              </Txt>
            ) : null}
          </View>
          {instructor ? (
            <ContactButtons
              name={name}
              phone={instructor.phone ?? ''}
              whatsapp={whatsappOf(instructor)}
            />
          ) : null}
        </View>
        {children}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 0, gap: 0, overflow: 'hidden' },
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  soon: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  body: { padding: space.lg, gap: space.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});

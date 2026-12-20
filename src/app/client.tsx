import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LinkedClients } from '@/components/linked-clients';
import { Avatar, PersonTags } from '@/components/person-card';
import { PersonHero } from '@/components/person-hero';
import { Card, Empty, ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useClient, useClientLessons } from '@/lib/hooks';
import { phoneCountry, whatsappOf } from '@/lib/phone';
import { fmtRange, fromISODate, nowMin, todayISO } from '@/lib/time';
import { fullName, type Client, type Lesson } from '@/lib/types';
import { fonts, space, useTheme } from '@/theme';

/** Lessons shown before "Show n more"; every lesson ahead is always shown. */
const SHORT_LIST = 5;

/** `/client?id=…`: a client at a glance: contacts, notes, lessons, who they came with. */
export default function ClientRoute() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { client, error } = useClient(id);
  if (client === undefined && id) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <Loading />
      </Screen>
    );
  }
  if (!client) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <ErrorText text={error} />
        <Empty
          icon="person-remove-outline"
          title={t('client_notFound')}
          text={t('notFound_hint')}
        />
      </Screen>
    );
  }
  return <ClientPage key={client.id} client={client} />;
}

function ClientPage({ client }: { client: Client }) {
  const { t, lang } = useI18n();
  const th = useTheme();
  const country = phoneCountry(client.phone, lang);
  const whatsapp = whatsappOf(client);
  return (
    <Screen edges={['left', 'right', 'bottom']} contentStyle={{ maxWidth: 720 }}>
      <PersonHero
        avatar={<Avatar person={client} level={client.level} scale={1.25} onDark />}
        name={fullName(client)}
        lines={[
          [client.phone, country].filter(Boolean).join(' · '),
          whatsapp && whatsapp !== client.phone ? t('wa_short', { phone: whatsapp }) : null,
          client.email,
        ]}
        phone={client.phone}
        whatsapp={whatsapp}>
        <PersonTags level={client.level} ageGroup={client.ageGroup} lang={client.lang} onDark />
      </PersonHero>

      {client.notes ? (
        <Card style={styles.line}>
          <Ionicons name="document-text-outline" size={22} color={th.text} />
          <View style={{ flex: 1 }}>
            <Txt variant="caption" muted>
              {t('client_notesTitle')}
            </Txt>
            <Txt>{client.notes}</Txt>
          </View>
        </Card>
      ) : null}

      <Pressable
        accessibilityRole="button"
        testID="client-edit"
        onPress={() => router.push({ pathname: '/client-edit', params: { id: client.id } })}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
        <Card style={styles.line}>
          <Ionicons name="create-outline" size={22} color={th.text} />
          <Txt variant="label" style={{ flex: 1 }}>
            {t('client_edit')}
          </Txt>
          <Ionicons name="chevron-forward" size={18} color={th.textMuted} />
        </Card>
      </Pressable>

      <Lessons clientId={client.id} />
      <LinkedClients client={client} />
    </Screen>
  );
}

/** Lessons ahead, the nearest first, then the past and cancelled ones, the latest first. */
function Lessons({ clientId }: { clientId: string }) {
  const { t } = useI18n();
  const th = useTheme();
  const lessons = useClientLessons(clientId);
  const [all, setAll] = useState(false);
  const today = todayISO();
  const isAhead = (l: Lesson) =>
    l.status !== 'cancelled' &&
    (l.date > today || (l.date === today && l.startMin + l.durationMin > nowMin()));
  const ahead = lessons.data.filter(isAhead).reverse();
  const rest = lessons.data.filter((l) => !isAhead(l));
  const sorted = [...ahead, ...rest];
  const shown = all ? sorted : sorted.slice(0, Math.max(ahead.length, SHORT_LIST));
  return (
    <Card style={{ gap: 0, paddingBottom: space.xs }}>
      <View style={styles.heading}>
        <Txt variant="heading">{t('stats_lessons')}</Txt>
        {sorted.length ? (
          <Txt variant="caption" muted>
            {t('client_lessonCount', { ahead: ahead.length, past: rest.length })}
          </Txt>
        ) : null}
      </View>
      <ErrorText text={lessons.error} />
      {lessons.loading ? <Loading /> : null}
      {!sorted.length && !lessons.loading ? (
        <Txt muted style={{ paddingBottom: space.md }}>
          {t('client_noLessons')}
        </Txt>
      ) : null}
      {shown.map((l) => (
        <LessonRow key={l.id} lesson={l} ahead={isAhead(l)} />
      ))}
      {shown.length < sorted.length ? (
        <Pressable
          accessibilityRole="button"
          testID="client-more-lessons"
          onPress={() => setAll(true)}
          style={({ pressed }) => [
            styles.more,
            { minHeight: th.touch, borderTopColor: th.line, opacity: pressed ? 0.6 : 1 },
          ]}>
          <Txt variant="label">
            {t('book_moreInstructors', { n: sorted.length - shown.length })}
          </Txt>
        </Pressable>
      ) : null}
    </Card>
  );
}

function LessonRow({ lesson: l, ahead }: { lesson: Lesson; ahead: boolean }) {
  const { t, locale } = useI18n();
  const th = useTheme();
  const date = fromISODate(l.date);
  const part = (o: Intl.DateTimeFormatOptions) => date.toLocaleDateString(locale, o);
  const otherYear = l.date.slice(0, 4) !== todayISO().slice(0, 4);
  // A confirmed lesson in the past needs no label: the dimmed date says it all.
  const status = ahead || l.status !== 'confirmed' ? l.status : null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/book', params: { id: l.id } })}
      style={({ pressed }) => [
        styles.lesson,
        { borderTopColor: th.line, opacity: pressed ? 0.6 : 1 },
      ]}>
      <View
        style={[
          styles.date,
          { backgroundColor: ahead ? th.accent : th.surfaceAlt, borderRadius: th.radius - 2 },
        ]}>
        <Txt variant="heading">{date.getDate()}</Txt>
        <Txt variant="caption">{part({ month: 'short' })}</Txt>
        {otherYear ? <Txt variant="caption">{date.getFullYear()}</Txt> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="label" muted={!ahead}>
          <Txt variant="label" muted={!ahead} style={{ textTransform: 'capitalize' }}>
            {part({ weekday: 'short' })}
          </Txt>
          , {fmtRange(l.startMin, l.durationMin)}
        </Txt>
        <Txt variant="caption" muted>
          {l.guest ? `${l.guest.name} · ` : ''}
          {l.instructorName || t('schedule_noInstructor')} · {t(l.discipline)} · {l.price} lei
        </Txt>
        {status ? (
          <Txt
            variant="caption"
            color={
              status === 'confirmed' ? th.success : status === 'pending' ? th.warning : th.danger
            }
            style={{ fontFamily: fonts.semibold }}>
            {t(`status_${status}`)}
          </Txt>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={th.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  heading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: space.md,
    paddingBottom: space.md,
  },
  lesson: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderTopWidth: 1,
    paddingVertical: space.md,
  },
  date: { width: 50, alignItems: 'center', paddingVertical: space.xs },
  more: { alignItems: 'center', justifyContent: 'center', borderTopWidth: 1 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { CountryFilter, countryOf, type CountryKey } from '@/components/country-filter';
import { Avatar, CardGrid, ContactButtons, Tag, useGridCard } from '@/components/person-card';
import { Button, Card, Empty, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useClients } from '@/lib/hooks';
import { phoneCountry, phoneMatches, whatsappOf } from '@/lib/phone';
import { fullName, type Client } from '@/lib/types';
import { piste, space, useTheme } from '@/theme';

export default function Clients() {
  const { t } = useI18n();
  const th = useTheme();
  const clients = useClients();
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState<CountryKey | null>(null);
  // The last client from the chosen country may be gone: show everyone again.
  const only = clients.data.some((c) => countryOf(c) === country) ? country : null;

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.data.filter(
      (c) =>
        (!only || countryOf(c) === only) &&
        (!q ||
          `${c.firstName} ${c.lastName} ${c.phone} ${c.email ?? ''}`.toLowerCase().includes(q) ||
          phoneMatches(c.phone, q)),
    );
  }, [search, only, clients.data]);

  return (
    <Screen edges={['left', 'right']}>
      <Row>
        <Button
          title=""
          icon={<Ionicons name="add" size={28} color={th.onPrimary} />}
          accessibilityLabel={t('clients_new')}
          onPress={() => router.push('/new-client')}
          testID="add-client"
        />
        {clients.data.length ? (
          <Txt
            variant="title"
            accessibilityLabel={t('clients_count', { n: list.length })}
            testID="clients-count">
            {list.length}
          </Txt>
        ) : null}
      </Row>

      <Field label={t('search')} value={search} onChangeText={setSearch} />
      {clients.data.length ? (
        <CountryFilter clients={clients.data} value={only} onChange={setCountry} />
      ) : null}
      <ErrorText text={clients.error} />
      {list.length === 0 && !clients.loading ? (
        search.trim() ? (
          <Empty icon="search" title={t('clients_noMatch')} text={t('clients_noMatchHint')} />
        ) : (
          <Empty icon="people-outline" title={t('clients_empty')} text={t('clients_emptyHint')} />
        )
      ) : null}
      <CardGrid>
        {list.map((c) => (
          <ClientCard key={c.id} client={c} />
        ))}
      </CardGrid>
    </Screen>
  );
}

function ClientCard({ client: c }: { client: Client }) {
  const { t, lang: appLang } = useI18n();
  const width = useGridCard();
  const country = phoneCountry(c.phone, appLang);
  const name = fullName(c);
  // The contact buttons sit beside the tap area: a button inside a button is invalid on the web.
  const open = {
    onPress: () => router.push({ pathname: '/client', params: { id: c.id } }),
    style: ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.6 : 1 }),
  };
  return (
    <Card style={[{ gap: space.md }, width]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Pressable
          {...open}
          accessibilityRole="button"
          accessibilityHint={t('client_tapToEdit')}
          style={(s) => [open.style(s), { flex: 1 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Avatar person={c} level={c.level} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="heading">{name}</Txt>
              <Txt variant="label" muted>
                {c.phone}
              </Txt>
            </View>
          </View>
        </Pressable>
        <ContactButtons name={name} phone={c.phone} whatsapp={whatsappOf(c)} />
      </View>
      {/* Same action as the name above: one stop is enough for a screen reader or the keyboard. */}
      <Pressable {...open} tabIndex={-1}>
        <View style={{ gap: space.sm }}>
          <Row style={{ gap: 6 }}>
            {c.level ? <Tag label={t(`level_${c.level}`)} dot={piste[c.level]} /> : null}
            {c.ageGroup ? <Tag label={t(`age_${c.ageGroup}`)} /> : null}
            {c.lang ? (
              <Tag
                label={t(`teach_${c.lang}`)}
                icon="chatbubble-ellipses-outline"
                accessibilityLabel={t('client_langShown', { name: t(`teach_${c.lang}`) })}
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
          {c.email ? (
            <Txt variant="caption" muted numberOfLines={1}>
              {c.email}
            </Txt>
          ) : null}
          {c.notes ? <Txt variant="caption">{c.notes}</Txt> : null}
        </View>
      </Pressable>
    </Card>
  );
}

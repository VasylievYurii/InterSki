import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ClientProfileInfo } from '@/components/client-profile';
import { CountryFilter, countryOf, type CountryKey } from '@/components/country-filter';
import { ContactPhone } from '@/components/contact-phone';
import { Button, Card, Empty, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useClients } from '@/lib/hooks';
import { phoneMatches, whatsappOf } from '@/lib/phone';
import { fullName } from '@/lib/types';

export default function Clients() {
  const { t } = useI18n();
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
        <Button title={t('clients_add')} onPress={() => router.push('/new-client')} />
      </Row>

      <Field label={t('search')} value={search} onChangeText={setSearch} />
      {clients.data.length ? (
        <>
          <CountryFilter clients={clients.data} value={only} onChange={setCountry} />
          <Txt variant="heading" testID="clients-count">
            {t('clients_count', { n: list.length })}
          </Txt>
        </>
      ) : null}
      <ErrorText text={clients.error} />
      {list.length === 0 && !clients.loading ? (
        search.trim() ? (
          <Empty icon="search" title={t('clients_noMatch')} text={t('clients_noMatchHint')} />
        ) : (
          <Empty icon="people-outline" title={t('clients_empty')} text={t('clients_emptyHint')} />
        )
      ) : null}
      {list.length ? (
        <Txt variant="caption" muted>
          {t('client_tapToEdit')}
        </Txt>
      ) : null}
      {list.map((c) => (
        <Pressable
          key={c.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/client', params: { id: c.id } })}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
          <Card>
            <Txt variant="label">{fullName(c)}</Txt>
            <View style={{ alignItems: 'flex-start' }}>
              <ContactPhone phone={c.phone} whatsapp={whatsappOf(c)} kind="link" />
            </View>
            {c.email ? <Txt muted>{c.email}</Txt> : null}
            <ClientProfileInfo
              level={c.level}
              ageGroup={c.ageGroup}
              lang={c.lang}
              phone={c.phone}
              notes={c.notes}
            />
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

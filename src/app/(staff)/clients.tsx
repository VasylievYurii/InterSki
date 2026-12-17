import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ClientProfileInfo } from '@/components/client-profile';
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

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? clients.data.filter(
          (c) =>
            `${c.firstName} ${c.lastName} ${c.phone} ${c.email ?? ''}`.toLowerCase().includes(q) ||
            phoneMatches(c.phone, q),
        )
      : clients.data;
  }, [search, clients.data]);

  return (
    <Screen edges={['left', 'right']}>
      <Row>
        <Button title={t('clients_add')} onPress={() => router.push('/new-client')} />
      </Row>

      <Field label={t('search')} value={search} onChangeText={setSearch} />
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

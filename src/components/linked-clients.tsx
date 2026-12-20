import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/person-card';
import { Button, Card, Chip, ErrorText, Field, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { linkClients, unlinkClient } from '@/lib/api';
import { useClients, useLinkedClients } from '@/lib/hooks';
import { phoneMatches } from '@/lib/phone';
import { fullName, type Client } from '@/lib/types';
import { space, useTheme } from '@/theme';

/** Who else was booked with this client: a tap opens their card, staff adds and removes people. */
export function LinkedClients({ client }: { client: Client }) {
  const { t } = useI18n();
  const th = useTheme();
  const linked = useLinkedClients(client);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (change: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await change();
      setAdding(false);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="heading">{t('client_linked')}</Txt>
        {adding ? null : (
          <Pressable
            accessibilityRole="button"
            testID="link-client"
            disabled={busy || linked.loading}
            hitSlop={8}
            onPress={() => setAdding(true)}
            style={({ pressed }) => ({
              minHeight: 44,
              justifyContent: 'center',
              opacity: pressed || busy ? 0.5 : 1,
            })}>
            <Txt variant="label">{t('client_link')}</Txt>
          </Pressable>
        )}
      </Row>
      <ErrorText text={linked.error ?? error} />
      {linked.data.map((c) => (
        <View key={c.id} style={{ borderTopWidth: 1, borderTopColor: th.line }}>
          <Row style={{ flexWrap: 'nowrap', paddingTop: space.sm }}>
            <Avatar person={c} level={c.level} scale={0.85} />
            <Pressable
              accessibilityRole="link"
              testID={`linked-${c.id}`}
              onPress={() => router.push({ pathname: '/client', params: { id: c.id } })}
              style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.7 : 1 })}>
              <Txt variant="label">{fullName(c)}</Txt>
              <Txt muted>{c.phone}</Txt>
            </Pressable>
            <Button
              title=""
              kind="ghost"
              icon={<Ionicons name="close" size={24} color={th.text} />}
              accessibilityLabel={t('client_unlink', { name: fullName(c) })}
              onPress={() => run(() => unlinkClient(c, [client, ...linked.data]))}
              disabled={busy}
              testID={`unlink-${c.id}`}
            />
          </Row>
        </View>
      ))}
      {adding ? (
        <Picker
          exclude={[client.id, ...linked.data.map((c) => c.id)]}
          onPick={(c, all) => run(() => linkClients(client, c, all))}
          onCancel={() => setAdding(false)}
          busy={busy}
        />
      ) : null}
    </Card>
  );
}

/** Mounted only while adding someone: it loads the whole clients list. */
function Picker({
  exclude,
  onPick,
  onCancel,
  busy,
}: {
  exclude: string[];
  onPick: (c: Client, all: Client[]) => void;
  onCancel: () => void;
  busy: boolean;
}) {
  const { t } = useI18n();
  const clients = useClients();
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const matches =
    q.length < 2
      ? []
      : clients.data
          .filter(
            (c) =>
              !exclude.includes(c.id) &&
              (`${fullName(c)} ${c.phone} ${c.email ?? ''}`.toLowerCase().includes(q) ||
                phoneMatches(c.phone, q)),
          )
          .slice(0, 6);
  return (
    <View style={{ gap: space.sm }}>
      <Field
        label={t('client_linkSearch')}
        value={search}
        onChangeText={setSearch}
        autoFocus
        testID="link-search"
      />
      <ErrorText text={clients.error} />
      {matches.map((c) => (
        <View key={c.id} pointerEvents={busy ? 'none' : 'auto'}>
          <Chip label={`${fullName(c)} · ${c.phone}`} onPress={() => onPick(c, clients.data)} />
        </View>
      ))}
      {q.length >= 2 && !clients.loading && !matches.length ? (
        <Txt muted>{t('clients_noMatch')}</Txt>
      ) : null}
      <Button title={t('cancel')} kind="secondary" onPress={onCancel} disabled={busy} />
    </View>
  );
}

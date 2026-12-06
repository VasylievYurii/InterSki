import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  ClientProfileInfo,
  ClientProfilePicker,
  type ClientProfile,
} from '@/components/client-profile';
import { ContactPhone } from '@/components/contact-phone';
import { PhoneField } from '@/components/phone-field';
import { WhatsAppFields } from '@/components/whatsapp-fields';
import { Button, Card, Empty, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { createClient } from '@/lib/api';
import { useClients } from '@/lib/hooks';
import { normalizePhone, optionalPhone, phoneMatches, whatsappOf } from '@/lib/phone';
import { fullName, isValidEmail } from '@/lib/types';

const EMPTY = { firstName: '', lastName: '', phone: '', whatsapp: '', email: '', notes: '' };
const NO_PROFILE = { level: null, ageGroup: null };

export default function Clients() {
  const { t } = useI18n();
  const clients = useClients();
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [profile, setProfile] = useState<ClientProfile>(NO_PROFILE);
  const [onWhatsApp, setOnWhatsApp] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const emailOk = isValidEmail(form.email);
  const phone = normalizePhone(form.phone);
  const whatsapp = onWhatsApp ? '' : optionalPhone(form.whatsapp);

  const add = async () => {
    if (!phone || whatsapp === null) return;
    setBusy(true);
    setError(null);
    try {
      await createClient({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone,
        phoneOnWhatsApp: onWhatsApp,
        whatsapp,
        email: form.email.trim().toLowerCase(),
        notes: form.notes.trim(),
        ...profile,
      });
      setForm(EMPTY);
      setProfile(NO_PROFILE);
      setOnWhatsApp(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      <Card>
        <Txt variant="heading">{t('clients_new')}</Txt>
        <Row style={{ alignItems: 'flex-start' }}>
          <Field
            label={t('firstName')}
            value={form.firstName}
            onChangeText={(v) => setForm({ ...form, firstName: v })}
          />
          <Field
            label={t('lastName')}
            value={form.lastName}
            onChangeText={(v) => setForm({ ...form, lastName: v })}
          />
          <PhoneField value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} />
          <Field
            label={t('clients_emailOptional')}
            value={form.email}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={(v) => setForm({ ...form, email: v })}
          />
        </Row>
        <WhatsAppFields
          phone={form.phone}
          onWhatsApp={onWhatsApp}
          setOnWhatsApp={setOnWhatsApp}
          whatsapp={form.whatsapp}
          setWhatsapp={(v) => setForm({ ...form, whatsapp: v })}
        />
        {whatsapp === null ? <ErrorText text={t('phone_invalid')} /> : null}
        <ClientProfilePicker value={profile} onChange={setProfile} />
        <Field
          label={t('client_notes')}
          value={form.notes}
          onChangeText={(v) => setForm({ ...form, notes: v })}
          multiline
        />
        <ErrorText text={emailOk ? error : t('clients_invalidEmail')} />
        <Button
          title={t('add')}
          onPress={add}
          loading={busy}
          disabled={!form.firstName.trim() || !phone || whatsapp === null || !emailOk}
        />
      </Card>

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
            <ClientProfileInfo level={c.level} ageGroup={c.ageGroup} notes={c.notes} />
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

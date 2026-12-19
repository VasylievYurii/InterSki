import { router } from 'expo-router';
import { useState } from 'react';

import {
  ClientLanguagePicker,
  ClientProfilePicker,
  type ClientProfile,
} from '@/components/client-profile';
import { DuplicateClient, useDuplicates } from '@/components/duplicate-client';
import { goBack } from '@/components/header-back';
import { PhoneField } from '@/components/phone-field';
import { Button, Card, ErrorText, Field, Row, Screen } from '@/components/ui';
import { WhatsAppFields } from '@/components/whatsapp-fields';
import { useI18n } from '@/i18n';
import { createClient } from '@/lib/api';
import { useClients } from '@/lib/hooks';
import { normalizePhone, optionalPhone } from '@/lib/phone';
import { isValidEmail, type TeachLang } from '@/lib/types';

const EMPTY = { firstName: '', lastName: '', phone: '', whatsapp: '', email: '', notes: '' };
const NO_PROFILE = { level: null, ageGroup: null };

/** `/new-client`: staff adds a client (Clients tab). */
export default function NewClient() {
  const { t } = useI18n();
  const [form, setForm] = useState(EMPTY);
  const [profile, setProfile] = useState<ClientProfile>(NO_PROFILE);
  const [lang, setLang] = useState<TeachLang | null>(null);
  const [onWhatsApp, setOnWhatsApp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailOk = isValidEmail(form.email);
  const phone = normalizePhone(form.phone);
  const whatsapp = onWhatsApp ? '' : optionalPhone(form.whatsapp);
  const clients = useClients();
  const duplicates = useDuplicates(clients.data, phone, form.email);

  const add = async () => {
    if (!phone || whatsapp === null || duplicates.undecided) return;
    setBusy(true);
    setError(null);
    try {
      await createClient(
        {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone,
          phoneOnWhatsApp: onWhatsApp,
          whatsapp,
          email: form.email.trim().toLowerCase(),
          notes: form.notes.trim(),
          ...profile,
          lang,
        },
        duplicates.matches,
        clients.data,
      );
      goBack();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Card>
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
          <PhoneField
            value={form.phone}
            onChangeText={(v) => setForm({ ...form, phone: v })}
            showCountry
          />
          <Field
            label={t('clients_emailOptional')}
            value={form.email}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={(v) => setForm({ ...form, email: v })}
          />
        </Row>
        {/* While saving, the new card itself already shows up in the list. */}
        {busy ? null : (
          <DuplicateClient
            {...duplicates}
            onSame={(c) => router.replace({ pathname: '/client', params: { id: c.id } })}
          />
        )}
        <WhatsAppFields
          onWhatsApp={onWhatsApp}
          setOnWhatsApp={setOnWhatsApp}
          whatsapp={form.whatsapp}
          setWhatsapp={(v) => setForm({ ...form, whatsapp: v })}
        />
        {whatsapp === null ? <ErrorText text={t('phone_invalid')} /> : null}
        <ClientProfilePicker value={profile} onChange={setProfile} />
        <ClientLanguagePicker value={lang} onChange={setLang} />
        <Field
          label={t('client_notes')}
          value={form.notes}
          onChangeText={(v) => setForm({ ...form, notes: v })}
          multiline
        />
        <ErrorText text={emailOk ? (error ?? clients.error) : t('clients_invalidEmail')} />
        {duplicates.undecided && !busy ? <ErrorText text={t('dup_choose')} /> : null}
        <Button
          title={t('add')}
          onPress={add}
          loading={busy}
          disabled={
            !form.firstName.trim() ||
            !phone ||
            whatsapp === null ||
            !emailOk ||
            clients.loading ||
            duplicates.undecided
          }
        />
      </Card>
    </Screen>
  );
}

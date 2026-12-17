import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable } from 'react-native';

import { ClientLanguagePicker, ClientProfilePicker } from '@/components/client-profile';
import { ContactPhone } from '@/components/contact-phone';
import { DeleteSection } from '@/components/delete-section';
import { goBack } from '@/components/header-back';
import { PhoneField } from '@/components/phone-field';
import { WhatsAppFields } from '@/components/whatsapp-fields';
import { StatusBadge } from '@/components/status-badge';
import { Button, Card, Empty, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { deleteClient, updateClient, updateLesson } from '@/lib/api';
import { useClient, useClientLessons, useLinkedClients } from '@/lib/hooks';
import { normalizePhone, optionalPhone, whatsappOf } from '@/lib/phone';
import { fmtDayLong, fmtRange, todayISO } from '@/lib/time';
import { clientCopy, fullName, isValidEmail, type Client, type Lesson } from '@/lib/types';

/** `/client?id=…`: staff edits a client and sees all of their lessons. */
export default function ClientRoute() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { client, error } = useClient(id);
  // Just deleted here: the screen is closing, so don't say the client wasn't found.
  const [deleted, setDeleted] = useState(false);
  if ((client === undefined && id) || (!client && deleted)) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <ActivityIndicator />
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
  // Keyed so the form starts from the saved values once, then keeps the user's edits.
  return <ClientForm key={client.id} client={client} onDelete={setDeleted} />;
}

function ClientForm({
  client,
  onDelete,
}: {
  client: Client;
  /** true when the deletion starts, false if it failed. */
  onDelete: (deleted: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const lessons = useClientLessons(client.id);
  const [form, setForm] = useState({
    firstName: client.firstName,
    lastName: client.lastName,
    phone: client.phone,
    whatsapp: client.whatsapp ?? '',
    email: client.email ?? '',
    notes: client.notes ?? '',
  });
  const [profile, setProfile] = useState({
    level: client.level ?? null,
    ageGroup: client.ageGroup ?? null,
  });
  const [lang, setLang] = useState(client.lang ?? null);
  const [onWhatsApp, setOnWhatsApp] = useState(client.phoneOnWhatsApp ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phone = normalizePhone(form.phone);
  const whatsapp = onWhatsApp ? '' : optionalPhone(form.whatsapp);
  const next = {
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    phone: phone ?? '',
    phoneOnWhatsApp: onWhatsApp,
    whatsapp: whatsapp ?? '',
    email: form.email.trim().toLowerCase(),
    notes: form.notes.trim(),
    ...profile,
    lang,
  };
  const changed =
    next.firstName !== client.firstName ||
    next.lastName !== client.lastName ||
    next.phone !== client.phone ||
    next.phoneOnWhatsApp !== client.phoneOnWhatsApp ||
    next.whatsapp !== (client.whatsapp ?? '') ||
    next.email !== (client.email ?? '') ||
    next.notes !== (client.notes ?? '') ||
    next.level !== (client.level ?? null) ||
    next.ageGroup !== (client.ageGroup ?? null) ||
    next.lang !== (client.lang ?? null);
  const canSave =
    changed && !!next.firstName && !!phone && whatsapp !== null && isValidEmail(next.email);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await updateClient(client.id, next);
      // Lessons keep a copy of the client (instructors can't read clients):
      // refresh it on upcoming ones so the instructor sees the current details.
      const copy = clientCopy({ id: client.id, ...next });
      const today = todayISO();
      const stale = lessons.data.filter(
        (l: Lesson) =>
          l.date >= today &&
          l.status !== 'cancelled' &&
          (l.clientName !== copy.clientName ||
            l.clientPhone !== copy.clientPhone ||
            (l.clientWhatsApp ?? '') !== copy.clientWhatsApp ||
            (l.clientLevel ?? null) !== copy.clientLevel ||
            (l.clientAge ?? null) !== copy.clientAge ||
            (l.clientLang ?? null) !== copy.clientLang ||
            (l.clientNotes ?? '') !== copy.clientNotes),
      );
      for (const l of stale) {
        await updateLesson(l.id, copy, 'edited', ['client']);
      }
      goBack();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const remove = async () => {
    setDeleting(true);
    setDeleteError(null);
    onDelete(true);
    try {
      await deleteClient(client.id);
      goBack();
    } catch (e) {
      onDelete(false);
      setDeleteError(String(e));
      setDeleting(false);
    }
  };

  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v });
  const changedBy = client.updatedByName;
  const changedAt = client.updatedAt?.toMillis?.();

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <ContactPhone phone={client.phone} whatsapp={whatsappOf(client)} />
      <Card>
        <Row style={{ alignItems: 'flex-start' }}>
          <Field label={t('firstName')} value={form.firstName} onChangeText={set('firstName')} />
          <Field label={t('lastName')} value={form.lastName} onChangeText={set('lastName')} />
          <PhoneField value={form.phone} onChangeText={set('phone')} showCountry />
          <Field
            label={t('clients_emailOptional')}
            value={form.email}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={set('email')}
          />
        </Row>
        <WhatsAppFields
          onWhatsApp={onWhatsApp}
          setOnWhatsApp={setOnWhatsApp}
          whatsapp={form.whatsapp}
          setWhatsapp={set('whatsapp')}
        />
        {whatsapp === null ? <ErrorText text={t('phone_invalid')} /> : null}
        {isValidEmail(form.email) ? null : <ErrorText text={t('clients_invalidEmail')} />}
        <ClientProfilePicker value={profile} onChange={setProfile} />
        <ClientLanguagePicker value={lang} onChange={setLang} />
        <Field label={t('client_notes')} value={form.notes} onChangeText={set('notes')} multiline />
        <Txt variant="caption" muted>
          {t('client_syncNote')}
        </Txt>
        {changedBy ? (
          <Txt variant="caption" muted>
            {t('audit_changed', { name: changedBy })}
            {changedAt
              ? ` · ${new Date(changedAt).toLocaleString(locale, {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : ''}
          </Txt>
        ) : null}
        <ErrorText text={error} />
        <Button title={t('edit_save')} onPress={save} loading={busy} disabled={!canSave} />
      </Card>

      <LinkedClients client={client} />

      <DeleteSection
        lessons={lessons}
        title={t('client_delete')}
        question={t('client_deleteAsk', { name: fullName(client) })}
        yes={t('client_deleteYes')}
        blocked={(n, days) => t('client_deleteBlocked', { n, days })}
        onDelete={remove}
        busy={deleting}
        error={deleteError}
        testID="delete-client"
      />

      <Txt variant="heading">{t('client_lessons', { n: lessons.data.length })}</Txt>
      <ErrorText text={lessons.error} />
      {lessons.data.length === 0 && !lessons.loading ? (
        <Empty icon="calendar-outline" text={t('client_noLessons')} />
      ) : null}
      {lessons.data.map((l) => (
        <Pressable
          key={l.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/book', params: { id: l.id } })}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="label" style={{ textTransform: 'capitalize' }}>
                {fmtDayLong(l.date, locale)}, {fmtRange(l.startMin, l.durationMin)}
              </Txt>
              <StatusBadge status={l.status} />
            </Row>
            <Txt muted>
              {l.guest ? `${l.guest.name} · ` : ''}
              {l.instructorName || t('schedule_noInstructor')} · {t(l.discipline)} · {l.price} lei
            </Txt>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

/** Who else was booked with this client; a tap opens their card. */
function LinkedClients({ client }: { client: Client }) {
  const { t } = useI18n();
  const linked = useLinkedClients(client);
  if (linked.data.length === 0 && !linked.error) return null;
  return (
    <>
      <Txt variant="heading">{t('client_linked')}</Txt>
      <ErrorText text={linked.error} />
      {linked.data.map((c) => (
        <Pressable
          key={c.id}
          accessibilityRole="link"
          testID={`linked-${c.id}`}
          onPress={() => router.push({ pathname: '/client', params: { id: c.id } })}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
          <Card>
            <Txt variant="label">{fullName(c)}</Txt>
            <Txt muted>{c.phone}</Txt>
          </Card>
        </Pressable>
      ))}
    </>
  );
}

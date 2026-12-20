import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ClientFormFields, useClientForm } from '@/components/client-form';
import { DeleteSection } from '@/components/delete-section';
import { FormFooter } from '@/components/form';
import { goBack } from '@/components/header-back';
import { Empty, ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { deleteClient, updateClient, updateLesson } from '@/lib/api';
import { useClient, useClientLessons } from '@/lib/hooks';
import { todayISO } from '@/lib/time';
import { clientCopy, fullName, type Client, type Lesson } from '@/lib/types';

/** `/client-edit?id=…`: staff changes a client's details, or deletes the client. */
export default function ClientEditRoute() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { client, error } = useClient(id);
  // Just deleted here: the screen is closing, so don't say the client wasn't found.
  const [deleted, setDeleted] = useState(false);
  if ((client === undefined && id) || (!client && deleted)) {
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
  const form = useClientForm(client);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next = form.values;
  const changed =
    next.firstName !== client.firstName ||
    next.lastName !== client.lastName ||
    next.phone !== client.phone ||
    next.phoneOnWhatsApp !== (client.phoneOnWhatsApp ?? false) ||
    next.whatsapp !== (client.whatsapp ?? '') ||
    next.email !== (client.email ?? '') ||
    next.notes !== (client.notes ?? '') ||
    next.level !== (client.level ?? null) ||
    next.ageGroup !== (client.ageGroup ?? null) ||
    next.lang !== (client.lang ?? null);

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
      // Past the client's own page, which has nothing to show any more.
      router.dismissTo('/clients');
    } catch (e) {
      onDelete(false);
      setDeleteError(String(e));
      setDeleting(false);
    }
  };

  const changedAt = client.updatedAt?.toMillis?.();

  return (
    <Screen
      edges={['left', 'right', 'bottom']}
      contentStyle={{ maxWidth: 720 }}
      footer={
        <>
          <ErrorText text={error} />
          <FormFooter
            title={fullName(next)}
            text={form.summary}
            action={t('save')}
            onPress={save}
            loading={busy}
            // The upcoming lessons get the new details too, so all of them must be known.
            disabled={!changed || !form.valid || lessons.partial}
            testID="client-save"
          />
        </>
      }>
      <ClientFormFields form={form} />
      <Txt variant="caption" muted>
        {t('client_syncNote')}
      </Txt>
      {client.updatedByName ? (
        <Txt variant="caption" muted>
          {t('audit_changed', { name: client.updatedByName })}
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
    </Screen>
  );
}

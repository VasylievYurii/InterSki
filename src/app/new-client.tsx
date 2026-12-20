import { router } from 'expo-router';
import { useState } from 'react';

import { ClientFormFields, useClientForm } from '@/components/client-form';
import { DuplicateClient, useDuplicates } from '@/components/duplicate-client';
import { FormFooter } from '@/components/form';
import { goBack } from '@/components/header-back';
import { ErrorText, Screen } from '@/components/ui';
import { useI18n } from '@/i18n';
import { createClient } from '@/lib/api';
import { useClients } from '@/lib/hooks';
import { normalizePhone } from '@/lib/phone';

/** `/new-client`: staff adds a client (Clients tab). */
export default function NewClient() {
  const { t } = useI18n();
  const form = useClientForm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clients = useClients();
  const duplicates = useDuplicates(clients.data, normalizePhone(form.text.phone), form.text.email);

  const add = async () => {
    if (!form.valid || duplicates.undecided) return;
    setBusy(true);
    setError(null);
    try {
      await createClient(form.values, duplicates.matches, clients.data);
      goBack();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <Screen
      edges={['left', 'right', 'bottom']}
      contentStyle={{ maxWidth: 720 }}
      footer={
        <>
          <ErrorText text={error ?? clients.error} />
          {duplicates.undecided && !busy ? <ErrorText text={t('dup_choose')} /> : null}
          <FormFooter
            title={`${form.values.firstName} ${form.values.lastName}`.trim() || t('clients_new')}
            text={form.summary}
            action={t('add')}
            onPress={add}
            loading={busy}
            disabled={!form.valid || clients.loading || duplicates.undecided}
            testID="client-add"
          />
        </>
      }>
      <ClientFormFields
        form={form}
        afterPhone={
          // While saving, the new card itself already shows up in the list.
          busy ? null : (
            <DuplicateClient
              {...duplicates}
              onSame={(c) => router.replace({ pathname: '/client', params: { id: c.id } })}
            />
          )
        }
      />
    </Screen>
  );
}

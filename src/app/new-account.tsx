import { useState } from 'react';

import { FormFooter, FormSection, Pair } from '@/components/form';
import { goBack } from '@/components/header-back';
import { LanguagesField } from '@/components/languages-field';
import { PhoneField } from '@/components/phone-field';
import { ErrorText, Field, Screen, Segment } from '@/components/ui';
import { WhatsAppFields } from '@/components/whatsapp-fields';
import { useI18n, type StringKey } from '@/i18n';
import { createStaffAccount, sheetNameToSave } from '@/lib/api';
import { parsePercent } from '@/lib/percent';
import { optionalPhone } from '@/lib/phone';
import { DEFAULT_TEACH_LANGS, type Role } from '@/lib/types';

const EMPTY = {
  firstName: '',
  lastName: '',
  phone: '',
  whatsapp: '',
  email: '',
  password: '',
  payPercent: '',
};

/** Firebase Auth error codes staff can do something about; anything else shows as it is. */
const ERRORS: Record<string, StringKey | undefined> = {
  'auth/email-already-in-use': 'team_errEmailTaken',
  'auth/invalid-email': 'clients_invalidEmail',
  'auth/weak-password': 'team_errWeakPassword',
  'auth/network-request-failed': 'team_errNetwork',
};

/** `/new-account`: staff creates a login for an instructor or another admin (Team tab). */
export default function NewAccount() {
  const { t } = useI18n();
  const [role, setRole] = useState<Role>('instructor');
  const [form, setForm] = useState(EMPTY);
  const [teachLangs, setTeachLangs] = useState(DEFAULT_TEACH_LANGS);
  /** null = not touched: the same as the first name. */
  const [sheetName, setSheetName] = useState<string | null>(null);
  const [onWhatsApp, setOnWhatsApp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof EMPTY) => (v: string) => setForm({ ...form, [k]: v });

  // Phone is optional for staff, but if given it must be a real number.
  const phone = optionalPhone(form.phone);
  const whatsapp = onWhatsApp ? '' : optionalPhone(form.whatsapp);
  const percent = role === 'instructor' ? parsePercent(form.payPercent) : undefined;

  const add = async () => {
    if (phone === null || whatsapp === null || percent === null) return;
    setBusy(true);
    setError(null);
    try {
      await createStaffAccount({
        role,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone,
        phoneOnWhatsApp: !!phone && onWhatsApp,
        whatsapp,
        email: form.email,
        password: form.password,
        payPercent: role === 'instructor' ? (percent ?? undefined) : undefined,
        sheetName: role === 'instructor' ? sheetNameToSave(sheetName, form.firstName) : undefined,
        teachLangs: role === 'instructor' ? teachLangs : undefined,
      });
      goBack();
    } catch (e) {
      const key = ERRORS[(e as { code?: string }).code ?? ''];
      setError(key ? t(key) : String(e));
      setBusy(false);
    }
  };

  const name = `${form.firstName.trim()} ${form.lastName.trim()}`.trim();
  return (
    <Screen
      edges={['left', 'right', 'bottom']}
      contentStyle={{ maxWidth: 720 }}
      footer={
        <>
          <ErrorText text={error} />
          <FormFooter
            title={name || t('team_newAccount')}
            text={t(`role_${role}`)}
            action={t('create')}
            onPress={add}
            loading={busy}
            disabled={
              !form.firstName.trim() ||
              !form.email.trim() ||
              form.password.length < 6 ||
              phone === null ||
              whatsapp === null ||
              percent === null
            }
            testID="account-create"
          />
        </>
      }>
      <Segment
        fill
        options={(['instructor', 'admin'] as Role[]).map((r) => ({
          value: r,
          label: t(`role_${r}`),
          testID: `role-${r}`,
        }))}
        value={role}
        onChange={setRole}
      />
      <FormSection icon="person-outline" title={t('form_contact')}>
        <Pair>
          <Field
            testID="account-first-name"
            label={t('firstName')}
            value={form.firstName}
            onChangeText={set('firstName')}
          />
          <Field
            testID="account-last-name"
            label={t('lastName')}
            value={form.lastName}
            onChangeText={set('lastName')}
          />
        </Pair>
        <PhoneField value={form.phone} onChangeText={set('phone')} />
        <WhatsAppFields
          onWhatsApp={onWhatsApp}
          setOnWhatsApp={setOnWhatsApp}
          whatsapp={form.whatsapp}
          setWhatsapp={set('whatsapp')}
        />
      </FormSection>
      <FormSection icon="key-outline" title={t('form_login')}>
        <Field
          testID="account-email"
          label={t('team_loginEmail')}
          value={form.email}
          autoCapitalize="none"
          keyboardType="email-address"
          onChangeText={set('email')}
        />
        <Field
          testID="account-password"
          label={t('team_tempPassword')}
          value={form.password}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          onChangeText={set('password')}
        />
      </FormSection>
      {role === 'instructor' ? (
        <FormSection icon="school-outline" title={t('form_work')}>
          <Field
            label={t('team_payPercent')}
            value={form.payPercent}
            keyboardType="numeric"
            onChangeText={set('payPercent')}
          />
          {percent === null ? <ErrorText text={t('team_percentInvalid')} /> : null}
          <Field
            label={t('team_sheetName')}
            value={sheetName ?? form.firstName}
            placeholder={form.firstName.trim()}
            onChangeText={setSheetName}
            testID="sheet-name"
          />
          <LanguagesField value={teachLangs} onChange={setTeachLangs} />
        </FormSection>
      ) : null}
    </Screen>
  );
}

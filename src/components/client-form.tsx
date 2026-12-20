import { useState, type ReactNode } from 'react';

import {
  ClientLanguagePicker,
  ClientProfilePicker,
  type ClientProfile,
} from '@/components/client-profile';
import { FormSection, Pair } from '@/components/form';
import { PhoneField } from '@/components/phone-field';
import { ErrorText, Field } from '@/components/ui';
import { WhatsAppFields } from '@/components/whatsapp-fields';
import { useI18n } from '@/i18n';
import { normalizePhone, optionalPhone } from '@/lib/phone';
import { isValidEmail, type Client, type TeachLang } from '@/lib/types';

/** What staff types about a client: for a new one, or starting from a saved one. */
export function useClientForm(client?: Client) {
  const { t } = useI18n();
  const [text, setText] = useState({
    firstName: client?.firstName ?? '',
    lastName: client?.lastName ?? '',
    phone: client?.phone ?? '',
    whatsapp: client?.whatsapp ?? '',
    email: client?.email ?? '',
    notes: client?.notes ?? '',
  });
  const [profile, setProfile] = useState<ClientProfile>({
    level: client?.level ?? null,
    ageGroup: client?.ageGroup ?? null,
  });
  const [lang, setLang] = useState<TeachLang | null>(client?.lang ?? null);
  const [onWhatsApp, setOnWhatsApp] = useState(client?.phoneOnWhatsApp ?? false);

  const phone = normalizePhone(text.phone);
  const whatsapp = onWhatsApp ? '' : optionalPhone(text.whatsapp);
  const emailOk = isValidEmail(text.email);
  const values = {
    firstName: text.firstName.trim(),
    lastName: text.lastName.trim(),
    phone: phone ?? '',
    phoneOnWhatsApp: onWhatsApp,
    whatsapp: whatsapp ?? '',
    email: text.email.trim().toLowerCase(),
    notes: text.notes.trim(),
    ...profile,
    lang,
  };
  return {
    text,
    set: (k: keyof typeof text) => (v: string) => setText({ ...text, [k]: v }),
    profile,
    setProfile,
    lang,
    setLang,
    onWhatsApp,
    setOnWhatsApp,
    whatsappOk: whatsapp !== null,
    emailOk,
    /** Ready to save. Only meaningful when `valid`. */
    values,
    valid: !!values.firstName && !!phone && whatsapp !== null && emailOk,
    /** "Beginner · Adult · English", for the bar with the button. */
    summary: [
      profile.level ? t(`level_${profile.level}`) : null,
      profile.ageGroup ? t(`age_${profile.ageGroup}`) : null,
      lang ? t(`teach_${lang}`) : null,
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

export function ClientFormFields({
  form: f,
  afterPhone,
}: {
  form: ReturnType<typeof useClientForm>;
  /** New client: who already has this phone or email. */
  afterPhone?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <>
      <FormSection icon="person-outline" title={t('form_contact')}>
        <Pair>
          <Field
            label={t('firstName')}
            value={f.text.firstName}
            onChangeText={f.set('firstName')}
            testID="client-first-name"
          />
          <Field
            label={t('lastName')}
            value={f.text.lastName}
            onChangeText={f.set('lastName')}
            testID="client-last-name"
          />
        </Pair>
        <PhoneField
          value={f.text.phone}
          onChangeText={f.set('phone')}
          showCountry
          testID="client-phone"
        />
        <WhatsAppFields
          onWhatsApp={f.onWhatsApp}
          setOnWhatsApp={f.setOnWhatsApp}
          whatsapp={f.text.whatsapp}
          setWhatsapp={f.set('whatsapp')}
        />
        {f.whatsappOk ? null : <ErrorText text={t('phone_invalid')} />}
        <Field
          label={t('clients_emailOptional')}
          value={f.text.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          onChangeText={f.set('email')}
          testID="client-email"
        />
        {f.emailOk ? null : <ErrorText text={t('clients_invalidEmail')} />}
        {afterPhone}
      </FormSection>
      <FormSection icon="school-outline" title={t('form_lesson')}>
        <ClientProfilePicker value={f.profile} onChange={f.setProfile} />
        <ClientLanguagePicker value={f.lang} onChange={f.setLang} />
        <Field
          label={t('client_notes')}
          value={f.text.notes}
          onChangeText={f.set('notes')}
          multiline
          testID="client-notes"
        />
      </FormSection>
    </>
  );
}

import Ionicons from '@expo/vector-icons/Ionicons';

import { PhoneField } from '@/components/phone-field';
import { Toggle } from '@/components/ui';
import { useI18n } from '@/i18n';

/**
 * Under a phone field: "This number is on WhatsApp", or a separate WhatsApp number
 * when it isn't. Always shown, off until staff turns it on, same in add and edit forms.
 */
export function WhatsAppFields({
  onWhatsApp,
  setOnWhatsApp,
  whatsapp,
  setWhatsapp,
}: {
  onWhatsApp: boolean;
  setOnWhatsApp: (v: boolean) => void;
  whatsapp: string;
  setWhatsapp: (v: string) => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <Toggle
        label={t('wa_onWhatsApp')}
        icon={<Ionicons name="logo-whatsapp" size={22} color="#0b7a3b" />}
        checked={onWhatsApp}
        onChange={setOnWhatsApp}
        testID="on-whatsapp"
      />
      {!onWhatsApp ? (
        <PhoneField label={t('wa_number')} value={whatsapp} onChangeText={setWhatsapp} />
      ) : null}
    </>
  );
}

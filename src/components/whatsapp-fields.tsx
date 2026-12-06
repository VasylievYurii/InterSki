import { PhoneField } from '@/components/phone-field';
import { Checkbox, Row } from '@/components/ui';
import { useI18n } from '@/i18n';

/**
 * Under a phone field: "This number is on WhatsApp", or a separate WhatsApp number
 * when it isn't. Always shown, unchecked until staff ticks it, same in add and edit forms.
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
      <Checkbox label={t('wa_onWhatsApp')} checked={onWhatsApp} onChange={setOnWhatsApp} />
      {!onWhatsApp ? (
        <Row style={{ alignItems: 'flex-start' }}>
          <PhoneField label={t('wa_number')} value={whatsapp} onChangeText={setWhatsapp} />
        </Row>
      ) : null}
    </>
  );
}

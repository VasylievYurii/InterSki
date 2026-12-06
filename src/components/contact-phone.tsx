import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Button, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { telHref, whatsappHref } from '@/lib/phone';
import { space, useTheme } from '@/theme';

/** WhatsApp's brand green, for its icon only. */
const WHATSAPP_GREEN = '#25d366';

/**
 * A phone number you can act on. Tapping it calls; when the person is on WhatsApp it
 * first opens two choices, "Call" and "WhatsApp".
 */
export function ContactPhone({
  phone,
  whatsapp,
  title,
  kind = 'secondary',
  style,
  textColor,
}: {
  phone: string;
  /** Number to message on WhatsApp; '' when there is none. */
  whatsapp?: string;
  /** Button text; the number itself by default. */
  title?: string;
  /** `link`: a compact "phone icon + number" line for cards. */
  kind?: 'primary' | 'secondary' | 'link';
  style?: Parameters<typeof Button>[0]['style'];
  textColor?: string;
}) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const [open, setOpen] = useState(false);
  const call = () => Linking.openURL(telHref(phone || whatsapp || ''));
  const hasWhatsApp = !!whatsapp;
  if (!phone && !whatsapp) return null;

  const toggle = () => (hasWhatsApp ? setOpen(!open) : call());
  const label = title ?? (phone || whatsapp || '');

  return (
    <View style={{ gap: space.sm }}>
      {kind === 'link' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hasWhatsApp ? tr('contact_choose', { phone: label }) : label}
          onPress={toggle}
          hitSlop={8}
          style={({ pressed }) => ({
            alignSelf: 'flex-start',
            minHeight: 44,
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}>
          <Row style={{ gap: 8, flexWrap: 'nowrap' }}>
            <Ionicons name="call-outline" size={18} color={t.text} />
            <Txt variant="label" style={{ textDecorationLine: 'underline' }}>
              {label}
            </Txt>
            {hasWhatsApp ? (
              <Ionicons name="logo-whatsapp" size={18} color={WHATSAPP_GREEN} />
            ) : null}
          </Row>
        </Pressable>
      ) : (
        <Button
          title={label}
          kind={kind}
          style={style}
          textColor={textColor}
          icon={
            <Ionicons
              name={hasWhatsApp ? 'logo-whatsapp' : 'call-outline'}
              size={20}
              color={textColor ?? (hasWhatsApp ? WHATSAPP_GREEN : t.text)}
            />
          }
          accessibilityLabel={hasWhatsApp ? tr('contact_choose', { phone }) : undefined}
          onPress={toggle}
        />
      )}
      {open ? (
        <Row style={{ flexWrap: 'nowrap' }}>
          {phone ? (
            <Button
              title={tr('contact_call')}
              kind="secondary"
              style={{ flex: 1, backgroundColor: t.surface }}
              icon={<Ionicons name="call" size={20} color={t.text} />}
              onPress={() => {
                setOpen(false);
                call();
              }}
            />
          ) : null}
          <Button
            title="WhatsApp"
            kind="secondary"
            style={{ flex: 1, backgroundColor: t.surface }}
            icon={<Ionicons name="logo-whatsapp" size={20} color={WHATSAPP_GREEN} />}
            onPress={() => {
              setOpen(false);
              Linking.openURL(whatsappHref(whatsapp!));
            }}
          />
        </Row>
      ) : null}
    </View>
  );
}

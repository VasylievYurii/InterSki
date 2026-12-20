import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';

import { Field, Txt, useFieldWidth } from '@/components/ui';
import { useI18n } from '@/i18n';
import { isValidPhone, normalizePhone, phoneCountry } from '@/lib/phone';
import { space, useTheme } from '@/theme';

/**
 * Phone input that refuses wrong numbers: the error shows once the user leaves the
 * field, and a valid number is rewritten in international format (+40 712 345 678).
 * Callers must also gate saving on isValidPhone().
 */
export function PhoneField({
  value,
  onChangeText,
  label,
  testID,
  showCountry = false,
}: {
  value: string;
  onChangeText: (v: string) => void;
  label?: string;
  testID?: string;
  /** Clients: once the number is right, the hint under it names its country. */
  showCountry?: boolean;
}) {
  const th = useTheme();
  const width = useFieldWidth();
  const { t, lang } = useI18n();
  // A prefilled number (editing) is checked at once; a new one after leaving the field.
  const [touched, setTouched] = useState(() => value.trim() !== '');
  const invalid = touched && value.trim() !== '' && !isValidPhone(value);
  const country = showCountry ? phoneCountry(value, lang) : null;
  return (
    <View style={[{ gap: space.xs }, width]}>
      <Field
        label={label ?? t('phone')}
        value={value}
        testID={testID}
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder="+40 7xx xxx xxx"
        onChangeText={onChangeText}
        onBlur={() => {
          setTouched(true);
          const n = normalizePhone(value);
          if (n && n !== value) onChangeText(n);
        }}
      />
      {/* width 0 + flexGrow: the message wraps under the input instead of widening it. */}
      <View style={{ flexDirection: 'row', gap: space.xs }}>
        {country ? <Ionicons name="checkmark-circle" size={16} color={th.success} /> : null}
        <Txt
          variant="caption"
          color={invalid ? th.danger : undefined}
          muted={!invalid}
          style={{ flexGrow: 1, width: 0 }}>
          {invalid
            ? t('phone_invalid')
            : country
              ? t('client_phoneCountry', { name: country })
              : t('phone_hint')}
        </Txt>
      </View>
    </View>
  );
}

import Ionicons from '@expo/vector-icons/Ionicons';
import type { CountryCode } from 'libphonenumber-js/max';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Txt, useFieldWidth } from '@/components/ui';
import { COUNTRY_NAMES } from '@/constants/countries';
import { useI18n } from '@/i18n';
import { phoneCountryCode } from '@/lib/phone';
import type { Client } from '@/lib/types';
import { space, useTheme } from '@/theme';

/** 'none' = the phone number doesn't tell the country. */
export type CountryKey = CountryCode | 'none';

export const countryOf = (c: Client): CountryKey => phoneCountryCode(c.phone) ?? 'none';

/** Drop-down with the countries the clients' phones are from, each with its number of clients. */
export function CountryFilter({
  clients,
  value,
  onChange,
}: {
  clients: Client[];
  /** null = all countries. */
  value: CountryKey | null;
  onChange: (country: CountryKey | null) => void;
}) {
  const { t, lang } = useI18n();
  const th = useTheme();
  const width = useFieldWidth();
  const [open, setOpen] = useState(false);

  const countries = useMemo(() => {
    const counts = new Map<CountryKey, number>();
    for (const c of clients) counts.set(countryOf(c), (counts.get(countryOf(c)) ?? 0) + 1);
    const name = (k: CountryKey) => (k === 'none' ? '' : COUNTRY_NAMES[k][lang]);
    return [...counts]
      .map(([key, n]) => ({ key, n, name: name(key) }))
      .sort(
        (a, b) =>
          Number(a.key === 'none') - Number(b.key === 'none') || a.name.localeCompare(b.name),
      );
  }, [clients, lang]);

  const label = (key: CountryKey | null) =>
    key === null
      ? t('clients_allCountries')
      : key === 'none'
        ? t('clients_noCountry')
        : COUNTRY_NAMES[key][lang];
  const options = [{ key: null, n: clients.length }, ...countries];
  const close = () => setOpen(false);

  return (
    <View style={[{ gap: space.xs }, width]}>
      <Txt variant="caption" muted>
        {t('clients_country')}
      </Txt>
      <Pressable
        testID="country-filter"
        accessibilityRole="button"
        accessibilityLabel={`${t('clients_country')}: ${label(value)}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.line,
          {
            minHeight: th.touch,
            borderWidth: 1.5,
            borderRadius: th.radius,
            borderColor: value ? th.accent : th.line,
            backgroundColor: value ? th.accent : th.surface,
            opacity: pressed ? 0.75 : 1,
          },
        ]}>
        <Txt variant="label" color={value ? th.onAccent : th.text} style={{ flex: 1 }}>
          {label(value)}
        </Txt>
        <Ionicons name="chevron-down" size={20} color={value ? th.onAccent : th.text} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <SafeAreaView style={styles.overlay}>
          {/* Behind the list: a tap outside closes it. */}
          <Pressable
            accessibilityLabel={t('cancel')}
            onPress={close}
            style={[StyleSheet.absoluteFill, styles.backdrop]}
          />
          <View style={[styles.list, { backgroundColor: th.surface, borderRadius: th.radius }]}>
            <ScrollView>
              {options.map(({ key, n }) => {
                const selected = key === value;
                return (
                  <Pressable
                    key={key ?? 'all'}
                    testID={`country-${key ?? 'all'}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      onChange(key);
                      close();
                    }}
                    style={({ pressed }) => [
                      styles.line,
                      {
                        minHeight: th.touch,
                        backgroundColor: selected ? th.accent : 'transparent',
                        opacity: pressed ? 0.6 : 1,
                      },
                    ]}>
                    <Txt
                      variant="label"
                      color={selected ? th.onAccent : th.text}
                      style={{ flex: 1 }}>
                      {label(key)}
                    </Txt>
                    <Txt variant="label" color={selected ? th.onAccent : th.textMuted}>
                      {n}
                    </Txt>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  list: { width: '100%', maxWidth: 420, maxHeight: '80%', overflow: 'hidden' },
});

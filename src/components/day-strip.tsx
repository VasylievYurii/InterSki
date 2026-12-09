import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { addDays, fmtDayShort, todayISO } from '@/lib/time';
import { space, useTheme } from '@/theme';

/**
 * Horizontal row of days from today on. A past day given at first (editing an old
 * lesson) starts the row instead, so it stays visible.
 */
export function DayStrip({
  value,
  onChange,
  days = 21,
}: {
  value: string;
  onChange: (date: string) => void;
  days?: number;
}) {
  const t = useTheme();
  const { locale } = useI18n();
  const today = todayISO();
  const [first] = useState(() => (value < today ? value : today));
  const list = Array.from({ length: days + 1 }, (_, i) => addDays(first, i));
  const size = Math.max(56, t.touch);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {list.map((d) => {
        const { weekday, day } = fmtDayShort(d, locale);
        const selected = d === value;
        return (
          <Pressable
            key={d}
            onPress={() => onChange(d)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.day,
              {
                width: size,
                minHeight: size + 8,
                borderRadius: t.radius,
                backgroundColor: selected ? t.accent : t.surface,
                borderColor: selected ? t.accent : t.line,
                opacity: pressed ? 0.7 : 1,
              },
            ]}>
            <Txt variant="caption" color={selected ? t.onAccent : t.textMuted}>
              {weekday}
            </Txt>
            <Txt variant="heading" color={selected ? t.onAccent : t.text}>
              {day}
            </Txt>
            {d === today ? (
              <View style={[styles.dot, { backgroundColor: selected ? t.onAccent : t.accent }]} />
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.sm, paddingVertical: space.xs },
  day: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, gap: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});

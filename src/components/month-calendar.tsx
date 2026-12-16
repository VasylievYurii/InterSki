import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import type { Lesson } from '@/lib/types';
import { addDays, fmtMonth, fromISODate, monthRange, todayISO, toISODate } from '@/lib/time';
import { workText, type DayWork } from '@/lib/work-schedule';
import { space, useTheme } from '@/theme';

export type DayLoad = { lessons: number; pending: number; bookedMin: number };

/** Per-day totals for the month grid (cancelled lessons don't count). */
export function loadByDay(lessons: Lesson[]) {
  const out = new Map<string, DayLoad>();
  for (const l of lessons) {
    if (l.status === 'cancelled') continue;
    const d = out.get(l.date) ?? { lessons: 0, pending: 0, bookedMin: 0 };
    d.lessons += 1;
    d.bookedMin += l.durationMin;
    if (l.status === 'pending') d.pending += 1;
    out.set(l.date, d);
  }
  return out;
}

/** Full weeks, Monday first, that cover `from`–`to`. */
export function monthWeeks(from: string, to: string) {
  const lead = (fromISODate(from).getDay() + 6) % 7; // Monday = 0
  const out: string[][] = [];
  for (
    let d = addDays(from, -lead);
    d <= to || out[out.length - 1]?.length < 7;
    d = addDays(d, 1)
  ) {
    if (!out.length || out[out.length - 1].length === 7) out.push([]);
    out[out.length - 1].push(d);
  }
  return out;
}

/** "Mon" … "Sun" in the user's language. */
export function useWeekdays() {
  const { locale } = useI18n();
  // 2024-01-01 was a Monday.
  return useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'short' }),
      ),
    [locale],
  );
}

/** Month grid for reception: lesson count and load bar per day, Monday first. */
export function MonthCalendar({
  value,
  onChange,
  load,
  capacityMin,
  tall = false,
  work,
  month,
  onMonth,
  minDate,
}: {
  value: string;
  onChange: (date: string) => void;
  load: Map<string, DayLoad>;
  /** Instructor-minutes available per day; the load bar is bookedMin / capacityMin. */
  capacityMin: number;
  /** Bigger cells for desk/web, where the calendar has its own column. */
  tall?: boolean;
  /** One instructor's calendar: crosses out days off, marks days with only some hours. */
  work?: (date: string) => DayWork | null;
  /**
   * Any date of the month to show, when leafing through months must not change `value`
   * (the booking form). By default the arrows pick a day of the new month.
   */
  month?: string;
  onMonth?: (date: string) => void;
  /** Earlier days can't be picked. */
  minDate?: string;
}) {
  const t = useTheme();
  const { t: tr, locale } = useI18n();
  const today = todayISO();
  const shown = month ?? value;
  const goTo = onMonth ?? onChange;
  const { from, to } = monthRange(shown);

  const weeks = useMemo(() => monthWeeks(from, to), [from, to]);
  const weekdays = useWeekdays();

  const shiftMonth = (n: number) => {
    const d = fromISODate(shown);
    const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
    // Same month as today → jump to today, otherwise the 1st.
    const iso = toISODate(target);
    goTo(iso.slice(0, 7) === today.slice(0, 7) ? today : iso);
  };

  return (
    <View
      style={[
        styles.box,
        { backgroundColor: t.surface, borderColor: t.line, borderRadius: t.radius },
      ]}>
      <View style={styles.header}>
        <NavButton icon="chevron-back" label={tr('calendar_prev')} onPress={() => shiftMonth(-1)} />
        <Txt
          variant="heading"
          style={{ textTransform: 'capitalize', flex: 1, textAlign: 'center' }}>
          {fmtMonth(shown, locale)}
        </Txt>
        {shown.slice(0, 7) !== today.slice(0, 7) ? (
          <Pressable
            onPress={() => goTo(today)}
            accessibilityRole="button"
            style={[styles.todayBtn, { borderColor: t.line, borderRadius: t.radius }]}>
            <Txt variant="caption">{tr('calendar_today')}</Txt>
          </Pressable>
        ) : null}
        <NavButton
          icon="chevron-forward"
          label={tr('calendar_next')}
          onPress={() => shiftMonth(1)}
        />
      </View>

      <View style={styles.week}>
        {weekdays.map((w) => (
          <Txt key={w} variant="caption" muted style={styles.weekday}>
            {w}
          </Txt>
        ))}
      </View>

      {weeks.map((week) => (
        <View key={week[0]} style={styles.week}>
          {week.map((d) => {
            const inMonth = d >= from && d <= to;
            const selected = d === value;
            const tooEarly = !!minDate && d < minDate;
            const isToday = d === today;
            const l = load.get(d);
            const w = inMonth ? work?.(d) : null;
            const ratio = l && capacityMin > 0 ? Math.min(1, l.bookedMin / capacityMin) : 0;
            const fg = selected ? t.onPrimary : inMonth ? t.text : t.textMuted;
            return (
              <Pressable
                key={d}
                disabled={tooEarly}
                onPress={() => onChange(d)}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: tooEarly }}
                accessibilityLabel={`${fromISODate(d).getDate()}, ${tr('schedule_lessons', { n: l?.lessons ?? 0 })}${w ? `, ${workText(w, tr)}` : ''}`}
                style={({ pressed }) => [
                  styles.cell,
                  tall && styles.cellTall,
                  {
                    borderRadius: t.radius - 4,
                    backgroundColor: selected
                      ? t.primary
                      : w === 'off'
                        ? t.surfaceAlt
                        : 'transparent',
                    borderColor: isToday && !selected ? t.primary : 'transparent',
                    opacity: pressed ? 0.7 : inMonth && !tooEarly ? 1 : 0.45,
                  },
                ]}>
                <Txt
                  variant="label"
                  color={fg}
                  style={w === 'off' ? { textDecorationLine: 'line-through' } : undefined}>
                  {fromISODate(d).getDate()}
                </Txt>
                <Txt
                  variant="caption"
                  color={selected ? t.onPrimary : t.textMuted}
                  style={styles.count}>
                  {l?.lessons ? (tall ? tr('calendar_lessons', { n: l.lessons }) : l.lessons) : ' '}
                </Txt>
                <View
                  style={[
                    styles.bar,
                    { backgroundColor: selected ? 'rgba(255,255,255,0.25)' : t.surfaceAlt },
                  ]}>
                  {ratio > 0 ? (
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${Math.max(12, ratio * 100)}%`,
                          backgroundColor: selected ? t.accent : t.primary,
                        },
                      ]}
                    />
                  ) : null}
                </View>
                {Array.isArray(w) ? (
                  <Ionicons name="time-outline" size={12} color={fg} style={styles.part} />
                ) : null}
                {l?.pending ? (
                  <View style={[styles.pending, { backgroundColor: t.warning }]} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function NavButton({
  icon,
  label,
  onPress,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  label: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.nav, { opacity: pressed ? 0.5 : 1 }]}>
      <Ionicons name={icon} size={22} color={t.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, padding: space.sm, gap: 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.xs },
  nav: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  todayBtn: { borderWidth: 1, paddingHorizontal: space.sm, paddingVertical: 4 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', textTransform: 'capitalize' },
  cell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
    minHeight: 58,
    borderWidth: 1.5,
    margin: 1,
  },
  cellTall: { minHeight: 84, justifyContent: 'center', gap: 2 },
  count: { minHeight: 16 },
  bar: { height: 4, width: '70%', borderRadius: 2, overflow: 'hidden', marginTop: 2 },
  barFill: { height: 4, borderRadius: 2 },
  part: { position: 'absolute', top: 4, left: 4 },
  pending: { position: 'absolute', top: 4, right: 4, width: 6, height: 6, borderRadius: 3 },
});

import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { monthWeeks, NavButton, useWeekdays } from '@/components/month-calendar';
import { Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { fmtMonth, fromISODate, monthRange, toISODate } from '@/lib/time';
import { workText, type DayWork } from '@/lib/work-schedule';
import { space, useTheme } from '@/theme';

/** "9–12", or "9–17*" when there is a gap in between. */
const shortHours = (work: DayWork | null) => {
  if (!Array.isArray(work) || !work.length) return '';
  const h = (m: number) =>
    m % 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : String(m / 60);
  return `${h(work[0].from)}–${h(work[work.length - 1].to)}${work.length > 1 ? '*' : ''}`;
};

/**
 * Month grid where an instructor picks work days: filled = the whole day, half filled
 * with hours = part of it, empty = not working. Tapping a day only reports it.
 */
export function WorkCalendar({
  month,
  onMonth,
  work,
  onDay,
  enabled,
  today,
  changed,
  waiting,
  lessons,
}: {
  /** Any date of the shown month. */
  month: string;
  onMonth: (date: string) => void;
  work: (date: string) => DayWork | null;
  onDay: (date: string) => void;
  enabled: (date: string) => boolean;
  /** Earlier days are dimmed. */
  today: string;
  /** Days with an unsent change, and days in a request that waits for an answer. */
  changed: (date: string) => boolean;
  waiting: (date: string) => boolean;
  /** Days that have lessons. */
  lessons: Set<string>;
}) {
  const t = useTheme();
  const { t: tr, locale } = useI18n();
  const { from, to } = monthRange(month);
  const weeks = useMemo(() => monthWeeks(from, to), [from, to]);
  const weekdays = useWeekdays();
  const shift = (n: number) => {
    const d = fromISODate(from);
    onMonth(toISODate(new Date(d.getFullYear(), d.getMonth() + n, 1)));
  };

  return (
    <View
      style={[
        styles.box,
        { backgroundColor: t.surface, borderColor: t.line, borderRadius: t.radius },
      ]}>
      <View style={styles.header}>
        <NavButton icon="chevron-back" label={tr('calendar_prev')} onPress={() => shift(-1)} />
        <Txt
          variant="heading"
          style={{ textTransform: 'capitalize', flex: 1, textAlign: 'center' }}>
          {fmtMonth(from, locale)}
        </Txt>
        <NavButton icon="chevron-forward" label={tr('calendar_next')} onPress={() => shift(1)} />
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
            if (d < from || d > to) return <View key={d} style={styles.cell} />;
            const w = work(d);
            const all = w === 'all';
            const part = Array.isArray(w);
            const can = enabled(d);
            const fg = all ? t.onAccent : part ? t.text : t.textMuted;
            return (
              <Pressable
                key={d}
                testID={`work-${d}`}
                disabled={!can}
                onPress={() => onDay(d)}
                accessibilityRole="button"
                accessibilityState={{ disabled: !can, selected: all || part }}
                accessibilityLabel={`${fromISODate(d).getDate()}${w ? `, ${workText(w, tr)}` : ''}`}
                style={({ pressed }) => [
                  styles.cell,
                  {
                    borderRadius: t.radius - 4,
                    backgroundColor: all ? t.accent : 'transparent',
                    borderColor: changed(d) ? t.warning : all || part ? t.accent : t.line,
                    borderWidth: changed(d) ? 4 : part ? 2.5 : 1,
                    opacity: pressed ? 0.6 : d < today ? 0.45 : 1,
                  },
                ]}>
                {part ? <PartFill radius={t.radius - 7} /> : null}
                <Txt variant="label" color={fg}>
                  {fromISODate(d).getDate()}
                </Txt>
                {/* No empty line: on a phone it would push the number up. */}
                {waiting(d) || part ? (
                  <Txt variant="caption" color={fg} numberOfLines={1} style={styles.hours}>
                    {waiting(d) ? '…' : shortHours(w)}
                  </Txt>
                ) : null}
                {lessons.has(d) ? (
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: all || t.name === 'indoor' ? t.onAccent : t.accent },
                    ]}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        <LegendItem label={tr('work_legendDay')} style={{ backgroundColor: t.accent }} />
        <LegendItem label={tr('work_legendHours')} style={{ borderColor: t.accent }}>
          <PartFill radius={2} />
        </LegendItem>
        <LegendItem label={tr('work_legendOff')} style={{ borderColor: t.textMuted }} />
      </View>
    </View>
  );
}

/** The lower half of a day with only some hours. */
function PartFill({ radius }: { radius: number }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.part,
        {
          backgroundColor: t.accent,
          opacity: t.name === 'outdoor' ? 0.35 : 0.6,
          borderBottomLeftRadius: radius,
          borderBottomRightRadius: radius,
        },
      ]}
    />
  );
}

function LegendItem({
  label,
  style,
  children,
}: {
  label: string;
  style: ViewStyle;
  children?: ReactNode;
}) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, style]}>{children}</View>
      <Txt variant="caption">{label}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, padding: space.sm, gap: 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.xs },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', textTransform: 'capitalize' },
  cell: { flex: 1, minHeight: 58, margin: 2, alignItems: 'center', justifyContent: 'center' },
  part: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%' },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.lg,
    rowGap: space.xs,
    padding: space.sm,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 16, height: 16, borderRadius: 4, borderWidth: 1.5, borderColor: 'transparent' },
  hours: { fontSize: 11, lineHeight: 14 },
  dot: { position: 'absolute', top: 5, right: 5, width: 6, height: 6, borderRadius: 3 },
});

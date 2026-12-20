import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { NavButton } from '@/components/month-calendar';
import { Chip, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { shiftPeriod, type Period } from '@/lib/earnings';
import { todayISO } from '@/lib/time';
import { space } from '@/theme';

/** Taps on the date in a row that reveal Month and Season, and the longest pause between two. */
const UNLOCK_TAPS = 9;
const UNLOCK_GAP_MS = 2000;

/**
 * The shown period. Month and Season stay hidden, with no hint on screen, until the date is
 * tapped 9 times in a row; leaving the screen hides them again. This only keeps them out of
 * sight: any staff account can still read the lessons behind them.
 */
export function usePeriod() {
  const [period, setPeriod] = useState<Period>('day');
  const [unlocked, setUnlocked] = useState(false);
  const dayTaps = useRef({ count: 0, at: 0 });

  useFocusEffect(
    useCallback(
      () => () => {
        dayTaps.current = { count: 0, at: 0 };
        setUnlocked(false);
        setPeriod('day');
      },
      [],
    ),
  );

  const onDayPress = () => {
    setPeriod('day');
    const now = Date.now();
    const { count, at } = dayTaps.current;
    const next = now - at <= UNLOCK_GAP_MS ? count + 1 : 1;
    dayTaps.current = { count: next, at: now };
    if (next >= UNLOCK_TAPS) setUnlocked(true);
  };

  return { period, setPeriod, unlocked, onDayPress };
}

/**
 * Which day, month or season is shown, with arrows to the next one. Nine taps on the date
 * reveal Day / Month / Season under it, see `usePeriod`.
 */
export function PeriodNav({
  picker,
  anchor,
  setAnchor,
  title,
}: {
  picker: ReturnType<typeof usePeriod>;
  anchor: string;
  setAnchor: (date: string) => void;
  title: string;
}) {
  const { t } = useI18n();
  const { period, setPeriod, unlocked, onDayPress } = picker;
  const today = todayISO();
  const shift = (n: number) => setAnchor(shiftPeriod(period, anchor, today, n));
  return (
    <View style={{ gap: space.sm }}>
      <Row style={{ flexWrap: 'nowrap' }}>
        <NavButton
          icon="chevron-back"
          label={t(
            period === 'day'
              ? 'stats_prevDay'
              : period === 'season'
                ? 'stats_prevSeason'
                : 'calendar_prev',
          )}
          onPress={() => shift(-1)}
        />
        {/* No button role or pointer: nothing should hint that the date can be tapped. */}
        <Pressable
          onPress={unlocked ? undefined : onDayPress}
          testID="period-title"
          style={{ flex: 1, minHeight: 40, justifyContent: 'center', cursor: 'auto' }}>
          <Txt
            variant="heading"
            style={{ textTransform: 'capitalize', textAlign: 'center', userSelect: 'none' }}>
            {title}
          </Txt>
        </Pressable>
        <NavButton
          icon="chevron-forward"
          label={t(
            period === 'day'
              ? 'stats_nextDay'
              : period === 'season'
                ? 'stats_nextSeason'
                : 'calendar_next',
          )}
          onPress={() => shift(1)}
        />
      </Row>
      {unlocked || anchor !== today ? (
        <Row style={{ justifyContent: 'center' }}>
          {unlocked
            ? (['day', 'month', 'season'] as const).map((p) => (
                <Chip
                  key={p}
                  label={t(`stats_${p}`)}
                  selected={period === p}
                  onPress={() => setPeriod(p)}
                />
              ))
            : null}
          {anchor !== today ? (
            <Chip label={t('calendar_today')} onPress={() => setAnchor(today)} />
          ) : null}
        </Row>
      ) : null}
    </View>
  );
}

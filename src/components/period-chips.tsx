import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { Chip } from '@/components/ui';
import { useI18n } from '@/i18n';
import type { Period } from '@/lib/earnings';

/** Taps on "Day" in a row that reveal Month and Season, and the longest pause between two. */
const UNLOCK_TAPS = 9;
const UNLOCK_GAP_MS = 2000;

/**
 * The shown period. Month and Season stay hidden, with no hint on screen, until "Day" is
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

/** Day / Month / Season chips for `usePeriod`; put them inside a `Row`. */
export function PeriodChips({
  period,
  setPeriod,
  unlocked,
  onDayPress,
}: ReturnType<typeof usePeriod>) {
  const { t } = useI18n();
  return (
    <>
      <Chip label={t('stats_day')} selected={period === 'day'} onPress={onDayPress} />
      {unlocked ? (
        <>
          <Chip
            label={t('stats_month')}
            selected={period === 'month'}
            onPress={() => setPeriod('month')}
          />
          <Chip
            label={t('stats_season')}
            selected={period === 'season'}
            onPress={() => setPeriod('season')}
          />
        </>
      ) : null}
    </>
  );
}

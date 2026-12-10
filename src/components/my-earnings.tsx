import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { ProfitChart } from '@/components/profit-chart';
import { Button, Card, Chip, ErrorText, Row, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import {
  lessonPay,
  periodRange,
  periodTicks,
  runningTotals,
  shiftPeriod,
  shortDate,
  type Period,
} from '@/lib/earnings';
import { useInstructorLessons } from '@/lib/hooks';
import { datesBetween, fmtDayLong, fmtHours, fmtMonth, fmtRange, todayISO } from '@/lib/time';
import type { UserProfile } from '@/lib/types';
import { space, useTheme } from '@/theme';

/**
 * An instructor's money: their percentage, what they earned for a day, month or season
 * (confirmed lessons), how many lessons and hours, and a running-total chart with a gray
 * forecast from lessons already booked. Reads only that instructor's lessons.
 * Instructors (Settings) see today only: no other days, months or the season.
 * `forStaff` (reception on the instructor's profile) gets day / month / season.
 */
export function MyEarnings({
  profile,
  forStaff = false,
}: {
  profile: UserProfile;
  forStaff?: boolean;
}) {
  const th = useTheme();
  const { t, locale } = useI18n();
  const today = todayISO();
  const [pickedPeriod, setPeriod] = useState<Period>('day');
  const [pickedAnchor, setAnchor] = useState(today);
  const period = forStaff ? pickedPeriod : 'day';
  const anchor = forStaff ? pickedAnchor : today;
  const range = periodRange(period, anchor);
  const lessons = useInstructorLessons(profile.id, range.from, range.to);
  const percent = profile.payPercent ?? 0;

  const s = useMemo(() => {
    const confirmed = lessons.data.filter((l) => l.status === 'confirmed');
    const worked = period === 'day' ? confirmed : confirmed.filter((l) => l.date <= today);
    const pay = (l: (typeof worked)[number]) => lessonPay(l, percent);
    const series =
      period === 'day'
        ? null
        : runningTotals(
            worked,
            confirmed.filter((l) => l.date > today),
            pay,
            range.from,
            range.to,
            today,
          );
    return {
      worked,
      earned: worked.reduce((sum, l) => sum + pay(l), 0),
      minutes: worked.reduce((sum, l) => sum + l.durationMin, 0),
      series,
    };
  }, [lessons.data, period, today, percent, range.from, range.to]);

  const points = (s.series?.actual ?? []).map((p) => ({
    label: shortDate(p.date, locale),
    value: p.value,
  }));
  const forecast = (s.series?.forecast?.points ?? []).map((p) => ({
    label: shortDate(p.date, locale),
    value: p.value,
  }));
  const expected = forecast.at(-1)?.value ?? 0;

  const title =
    period === 'day'
      ? fmtDayLong(anchor, locale)
      : period === 'season'
        ? t('stats_seasonTitle', { from: range.from.slice(0, 4), to: range.to.slice(2, 4) })
        : fmtMonth(anchor, locale);
  const earnedLabel =
    period === 'day'
      ? !forStaff
        ? t('earn_today')
        : anchor > today
          ? t('earn_dayAhead')
          : t('earn_day')
      : period === 'season'
        ? t('earn_season')
        : t('earn_month');

  return (
    <View style={{ gap: space.md }}>
      {forStaff ? null : <Txt variant="heading">{t('earn_title')}</Txt>}

      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <View style={{ flexShrink: 1 }}>
            <Txt muted>{forStaff ? t('earn_rateStaff') : t('earn_rate')}</Txt>
            <Txt variant="caption" muted>
              {profile.payPercent
                ? forStaff
                  ? t('earn_rateHintStaff')
                  : t('earn_rateHint')
                : forStaff
                  ? t('earn_rateMissingStaff')
                  : t('earn_rateMissing')}
            </Txt>
          </View>
          <Txt variant="title">{profile.payPercent ? `${percent}%` : '—'}</Txt>
        </Row>
      </Card>

      {forStaff ? (
        <>
          <Row>
            <Chip
              label={t('stats_day')}
              selected={period === 'day'}
              onPress={() => setPeriod('day')}
            />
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
            {anchor !== today ? (
              <Chip label={t('calendar_today')} onPress={() => setAnchor(today)} />
            ) : null}
          </Row>

          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <Button
              title=""
              kind="secondary"
              style={{ width: th.touch, paddingHorizontal: 0 }}
              icon={<Ionicons name="chevron-back" size={24} color={th.text} />}
              accessibilityLabel={
                period === 'day'
                  ? t('stats_prevDay')
                  : period === 'season'
                    ? t('stats_prevSeason')
                    : t('calendar_prev')
              }
              onPress={() => setAnchor(shiftPeriod(period, anchor, today, -1))}
            />
            <Txt
              variant="heading"
              style={{ textTransform: 'capitalize', flexShrink: 1, textAlign: 'center' }}>
              {title}
            </Txt>
            <Button
              title=""
              kind="secondary"
              style={{ width: th.touch, paddingHorizontal: 0 }}
              icon={<Ionicons name="chevron-forward" size={24} color={th.text} />}
              accessibilityLabel={
                period === 'day'
                  ? t('stats_nextDay')
                  : period === 'season'
                    ? t('stats_nextSeason')
                    : t('calendar_next')
              }
              onPress={() => setAnchor(shiftPeriod(period, anchor, today, 1))}
            />
          </Row>
        </>
      ) : (
        <Txt variant="heading" style={{ textTransform: 'capitalize' }}>
          {title}
        </Txt>
      )}
      <ErrorText text={lessons.error} />

      {/* The one number that matters, in the accent colour. */}
      <View
        style={{
          backgroundColor: th.accent,
          borderRadius: th.radius,
          padding: space.lg,
          gap: space.xs,
        }}>
        <Txt variant="label" color={th.onAccent}>
          {earnedLabel}
        </Txt>
        <Txt
          variant="title"
          color={th.onAccent}
          style={{ fontSize: 44 * th.fontScale, lineHeight: 50 * th.fontScale }}>
          {s.earned} lei
        </Txt>
        {period !== 'day' && expected > s.earned ? (
          <Txt variant="caption" color={th.onAccent}>
            {t('earn_withBooked', { n: expected })}
          </Txt>
        ) : null}
      </View>

      <Row style={{ flexWrap: 'nowrap' }}>
        <Card style={{ flex: 1 }}>
          <Txt muted>{t('stats_lessons')}</Txt>
          <Txt variant="title">{s.worked.length}</Txt>
        </Card>
        <Card style={{ flex: 1 }}>
          <Txt muted>{t('stats_worked')}</Txt>
          <Txt variant="title">{fmtHours(s.minutes)}</Txt>
        </Card>
      </Row>

      {period === 'day' ? (
        s.worked.length ? (
          <Card>
            {s.worked.map((l, i) => (
              <Row
                key={l.id}
                style={{
                  justifyContent: 'space-between',
                  flexWrap: 'nowrap',
                  paddingTop: i ? space.sm : 0,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: th.line,
                }}>
                <View style={{ flexShrink: 1 }}>
                  <Txt variant="label">{fmtRange(l.startMin, l.durationMin)}</Txt>
                  <Txt variant="caption" muted numberOfLines={1}>
                    {l.clientName || t('noClient')} · {l.price} lei
                  </Txt>
                </View>
                <Txt variant="heading">+{lessonPay(l, percent)} lei</Txt>
              </Row>
            ))}
          </Card>
        ) : (
          <Txt muted>{t('earn_none')}</Txt>
        )
      ) : (
        <Card>
          <Txt variant="heading">
            {period === 'season' ? t('earn_chartSeason') : t('earn_chartMonth')}
          </Txt>
          <Txt variant="caption" muted>
            {t('earn_chartHintStaff')}
          </Txt>
          {points.length || forecast.length > 1 ? (
            <ProfitChart
              points={points}
              forecast={forecast}
              forecastFrom={s.series?.forecast?.from ?? 0}
              labels={{ actual: t('stats_chartActual'), forecast: t('stats_chartForecast') }}
              slots={datesBetween(range.from, range.to).length}
              ticks={periodTicks(period, range.from, range.to, locale)}
              unit="lei"
              accessibilityLabel={t('earn_chartA11y', {
                value: points.at(-1)?.value ?? 0,
                forecast: expected,
              })}
            />
          ) : (
            <Txt muted>{t('earn_none')}</Txt>
          )}
        </Card>
      )}
    </View>
  );
}

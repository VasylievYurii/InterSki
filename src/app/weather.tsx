import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';

import { Card, Chip, ErrorText, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { fmtDayLong } from '@/lib/time';
import { describeWeather, fmtTemp, useWeather } from '@/lib/weather';
import { space, useTheme } from '@/theme';

/** The next 48 hours as rows, with a heading for each day. */
function HourlyList() {
  const th = useTheme();
  const { t, locale } = useI18n();
  const { data } = useWeather();
  if (!data) return null;
  const hours = data.hours.slice(0, 48);
  return (
    <Card style={{ gap: 0, paddingVertical: space.xs }}>
      {hours.map((h, i) => {
        const w = describeWeather(h.code, h.isDay);
        const day = h.time.slice(0, 10);
        const newDay = i === 0 || hours[i - 1].time.slice(0, 10) !== day;
        return (
          <View key={h.time}>
            {newDay ? (
              <Txt
                variant="label"
                muted
                style={{
                  textTransform: 'capitalize',
                  paddingTop: i ? space.md : space.sm,
                  paddingBottom: space.xs,
                }}>
                {fmtDayLong(day, locale)}
              </Txt>
            ) : null}
            <Row
              style={{
                flexWrap: 'nowrap',
                // Columns sized by the theme's text scale: instructors read larger type.
                gap: th.name === 'outdoor' ? space.sm : space.md,
                paddingVertical: space.sm,
                borderTopWidth: newDay ? 0 : 1,
                borderTopColor: th.line,
              }}>
              <Txt variant="label" numberOfLines={1} style={{ width: 56 * th.fontScale }}>
                {i === 0 ? t('wx_now') : h.time.slice(11, 16)}
              </Txt>
              <Ionicons name={w.icon} size={22 * th.fontScale} color={th.text} />
              <Txt
                variant="label"
                numberOfLines={1}
                style={{ width: 44 * th.fontScale, textAlign: 'right' }}>
                {fmtTemp(h.temp)}
              </Txt>
              <Txt muted style={{ flex: 1 }} numberOfLines={2}>
                {t(w.label)}
                {h.precipProb >= 20 ? ` · ${h.precipProb}%` : ''}
              </Txt>
              <Txt variant="caption" muted>
                {t('wx_windShort', { n: Math.round(h.wind) })}
              </Txt>
            </Row>
          </View>
        );
      })}
    </Card>
  );
}

/** `/weather`: forecast for Poiana Brașov, hour by hour by default, or by day. */
export default function WeatherScreen() {
  const th = useTheme();
  const { t, locale } = useI18n();
  const { data, error } = useWeather();
  const [view, setView] = useState<'hourly' | 'daily'>('hourly');
  const now = data?.now;
  const w = now ? describeWeather(now.code, now.isDay) : null;

  return (
    <Screen edges={['left', 'right', 'bottom']} contentStyle={{ maxWidth: 720 }}>
      <Txt variant="caption" muted>
        {t('wx_place')}
      </Txt>
      {now && w ? (
        <Row style={{ gap: space.md, flexWrap: 'nowrap' }}>
          <Ionicons name={w.icon} size={48} color={th.text} />
          <View style={{ flexShrink: 1 }}>
            <Txt variant="title">{fmtTemp(now.temp)}</Txt>
            <Txt muted>
              {t(w.label)} · {t('wx_wind', { n: Math.round(now.wind) })}
            </Txt>
          </View>
        </Row>
      ) : null}
      {error && !data ? <ErrorText text={t('wx_unavailable')} /> : null}

      <Row>
        <Chip
          label={t('wx_hourly')}
          selected={view === 'hourly'}
          onPress={() => setView('hourly')}
        />
        <Chip label={t('wx_daily')} selected={view === 'daily'} onPress={() => setView('daily')} />
      </Row>

      {view === 'hourly' ? (
        <HourlyList />
      ) : (
        data?.days.map((d) => {
          const dw = describeWeather(d.code);
          return (
            <Card key={d.date}>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                <Row style={{ gap: space.md, flexWrap: 'nowrap', flexShrink: 1 }}>
                  <Ionicons name={dw.icon} size={28} color={th.text} />
                  <View style={{ flexShrink: 1 }}>
                    <Txt variant="label" style={{ textTransform: 'capitalize' }}>
                      {fmtDayLong(d.date, locale)}
                    </Txt>
                    <Txt variant="caption" muted>
                      {t(dw.label)}
                      {d.precipProb >= 20 ? ` · ${d.precipProb}%` : ''}
                      {d.snowfall >= 0.5
                        ? ` · ${t('wx_snowCm', { n: Math.round(d.snowfall) })}`
                        : ''}
                      {` · ${t('wx_wind', { n: Math.round(d.wind) })}`}
                    </Txt>
                  </View>
                </Row>
                <Txt variant="label">
                  {fmtTemp(d.max)} / {fmtTemp(d.min)}
                </Txt>
              </Row>
            </Card>
          );
        })
      )}
      <Txt variant="caption" muted>
        {t('wx_source')}
      </Txt>
    </Screen>
  );
}

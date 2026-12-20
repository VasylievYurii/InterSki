import { useState } from 'react';
import { ScrollView } from 'react-native';

import { ErrorText, Loading, Screen, Txt } from '@/components/ui';
import { WeatherDayTile, WeatherHours, WeatherNow } from '@/components/weather-days';
import { useI18n } from '@/i18n';
import { useWeather } from '@/lib/weather';
import { space } from '@/theme';

/** `/weather`: Poiana Brașov now, the next days, and the chosen day hour by hour. */
export default function WeatherScreen() {
  const { t } = useI18n();
  const { data, error } = useWeather();
  const [picked, setPicked] = useState<string | null>(null);
  const day = data?.days.find((d) => d.date === picked) ?? data?.days[0];

  return (
    <Screen edges={['left', 'right', 'bottom']} contentStyle={{ maxWidth: 720 }}>
      {data ? <WeatherNow data={data} /> : error ? null : <Loading />}
      {error && !data ? <ErrorText text={t('wx_unavailable')} /> : null}
      {data && day ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.sm, flexGrow: 1 }}>
            {data.days.map((d, i) => (
              <WeatherDayTile
                key={d.date}
                day={d}
                today={i === 0}
                selected={d === day}
                onPress={() => setPicked(d.date)}
              />
            ))}
          </ScrollView>
          <WeatherHours
            key={day.date}
            day={day}
            hours={data.hours.filter((h) => h.time.startsWith(day.date))}
            today={day === data.days[0]}
          />
        </>
      ) : null}
      <Txt variant="caption" muted>
        {t('wx_source')}
      </Txt>
    </Screen>
  );
}

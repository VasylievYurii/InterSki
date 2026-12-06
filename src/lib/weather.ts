// Weather at the ski school, from Open-Meteo (free, no API key, CORS-enabled for the web).
// One shared fetch for the whole app, refreshed every 30 minutes; every component reading
// useWeather() sees the same data.
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';

import type { StringKey } from '@/i18n/en';

/** Poiana Brașov, Romania (base of the slopes, ~1020 m). */
export const POIANA_BRASOV = { latitude: 45.5947, longitude: 25.5536 } as const;

const REFRESH_MS = 30 * 60 * 1000;
const URL =
  'https://api.open-meteo.com/v1/forecast' +
  `?latitude=${POIANA_BRASOV.latitude}&longitude=${POIANA_BRASOV.longitude}` +
  '&current=temperature_2m,weather_code,is_day,wind_speed_10m' +
  '&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m,is_day' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum,wind_speed_10m_max' +
  '&timezone=Europe%2FBucharest&forecast_days=7';

export type HourWeather = {
  /** Local time at the resort, "2026-12-06T13:00". */
  time: string;
  temp: number;
  code: number;
  precipProb: number;
  wind: number;
  isDay: boolean;
};

export type DayWeather = {
  date: string;
  code: number;
  max: number;
  min: number;
  precipProb: number;
  /** cm */
  snowfall: number;
  wind: number;
};

export type Weather = {
  now: { temp: number; code: number; isDay: boolean; wind: number; time: string };
  /** From the current hour on (up to ~6 days). */
  hours: HourWeather[];
  days: DayWeather[];
  fetchedAt: number;
};

type State = { data: Weather | null; error: string | null };

let state: State = { data: null, error: null };
let inFlight: Promise<void> | null = null;
const listeners = new Set<(s: State) => void>();

function publish(next: State) {
  state = next;
  listeners.forEach((l) => l(state));
}

async function load() {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const res = await fetch(URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json();
      const nowHour = (j.current.time as string).slice(0, 13); // "2026-12-06T12"
      const h = j.hourly;
      const hours: HourWeather[] = (h.time as string[])
        .map((time, i) => ({
          time,
          temp: h.temperature_2m[i],
          code: h.weather_code[i],
          precipProb: h.precipitation_probability[i] ?? 0,
          wind: h.wind_speed_10m[i],
          isDay: h.is_day[i] === 1,
        }))
        .filter((x) => x.time.slice(0, 13) >= nowHour);
      const d = j.daily;
      const days: DayWeather[] = (d.time as string[]).map((date, i) => ({
        date,
        code: d.weather_code[i],
        max: d.temperature_2m_max[i],
        min: d.temperature_2m_min[i],
        precipProb: d.precipitation_probability_max[i] ?? 0,
        snowfall: d.snowfall_sum[i] ?? 0,
        wind: d.wind_speed_10m_max[i],
      }));
      publish({
        data: {
          now: {
            temp: j.current.temperature_2m,
            code: j.current.weather_code,
            isDay: j.current.is_day === 1,
            wind: j.current.wind_speed_10m,
            time: j.current.time,
          },
          hours,
          days,
          fetchedAt: Date.now(),
        },
        error: null,
      });
    } catch (e) {
      // Keep showing the last good forecast if a refresh fails.
      publish({ data: state.data, error: String(e) });
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

export function useWeather(): State {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    if (!state.data || Date.now() - state.data.fetchedAt > REFRESH_MS) load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      listeners.delete(setS);
      clearInterval(timer);
    };
  }, []);
  return s;
}

type IconName = ComponentProps<typeof Ionicons>['name'];
type ConditionKey = Extract<StringKey, `wx_${string}`>;

/** WMO weather code → icon and a short label key. */
export function describeWeather(
  code: number,
  isDay = true,
): { icon: IconName; label: ConditionKey } {
  if (code === 0) return { icon: isDay ? 'sunny' : 'moon', label: 'wx_clear' };
  if (code <= 2) return { icon: isDay ? 'partly-sunny' : 'cloudy-night', label: 'wx_partly' };
  if (code === 3) return { icon: 'cloudy', label: 'wx_cloudy' };
  if (code === 45 || code === 48) return { icon: 'cloud', label: 'wx_fog' };
  if (code >= 51 && code <= 57) return { icon: 'rainy', label: 'wx_drizzle' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82))
    return { icon: 'rainy', label: 'wx_rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86)
    return { icon: 'snow', label: 'wx_snow' };
  if (code >= 95) return { icon: 'thunderstorm', label: 'wx_storm' };
  return { icon: 'cloudy', label: 'wx_cloudy' };
}

/** Rounded, with a real minus sign (no "-0°"). */
export const fmtTemp = (t: number) => {
  const n = Math.round(t);
  return `${n < 0 ? '−' : ''}${Math.abs(n)}°`;
};

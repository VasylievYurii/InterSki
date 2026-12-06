import { useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { Row, Txt } from '@/components/ui';
import { space, useTheme } from '@/theme';

export type ChartPoint = { label: string; value: number };

/**
 * Series colors, checked with the dataviz validator against each theme's card surface
 * (light #ffffff, outdoor navy #0b222b): blue for what happened, a deliberate neutral
 * gray for the forecast (it must read as secondary). They stay apart under every
 * color-vision deficiency (ΔE ≥ 8).
 */
const SERIES = {
  indoor: { actual: '#257de0', forecast: '#7d878b' },
  outdoor: { actual: '#338ced', forecast: '#8a959a' },
} as const;

const HEIGHT = 180;
const LEFT = 52; // room for y-axis labels
const BOTTOM = 22; // room for x-axis labels
const TOP = 28; // room for the touch read-out

/** Axis top: a clean number at or above `v`. */
function niceMax(v: number) {
  if (v <= 0) return 100;
  const mag = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * mag >= v) ?? 10;
  return step * mag;
}

const compact = (n: number) =>
  n >= 10_000 ? `${Math.round(n / 1000)}K` : n.toLocaleString('en-US').replace(/,/g, ' ');

/**
 * Running total drawn with plain views (no native chart library, so it works in
 * Expo Go, the dev build and on the web alike). `points` is what happened, from
 * slot 0; `forecast`, if given, continues from slot `forecastFrom` in gray. Touch
 * or drag to read a day; each line's last value is labeled at its end.
 */
export function ProfitChart({
  points,
  forecast = [],
  forecastFrom = 0,
  slots,
  ticks,
  unit,
  labels,
  accessibilityLabel,
}: {
  points: ChartPoint[];
  forecast?: ChartPoint[];
  /** Slot index of forecast[0]. */
  forecastFrom?: number;
  /** Days on the x-axis (the whole period). */
  slots: number;
  /** Slot indexes with the x-axis label to show there. */
  ticks: { index: number; label: string }[];
  unit: string;
  labels: { actual: string; forecast: string };
  accessibilityLabel: string;
}) {
  const th = useTheme();
  const { actual: ACTUAL, forecast: FORECAST } = SERIES[th.name];
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  const plotW = Math.max(0, width - LEFT - space.sm);
  const plotH = HEIGHT - TOP - BOTTOM;
  const max = niceMax(Math.max(0, ...points.map((p) => p.value), ...forecast.map((p) => p.value)));
  const span = Math.max(slots, points.length, forecastFrom + forecast.length) - 1;
  const x = (i: number) => LEFT + (span <= 0 ? plotW / 2 : (i / span) * plotW);
  const y = (v: number) => TOP + plotH - (Math.max(0, v) / max) * plotH;
  const lastSlot = Math.max(points.length - 1, forecastFrom + forecast.length - 1);

  const pick = (e: GestureResponderEvent) => {
    if (lastSlot < 0 || !plotW) return;
    const rel = (e.nativeEvent.locationX - LEFT) / plotW;
    setActive(Math.min(lastSlot, Math.max(0, Math.round(rel * span))));
  };

  // What a touched slot shows: the actual value while there is one, else the forecast.
  const readOut = (() => {
    if (active === null) return null;
    if (active < points.length) return { point: points[active], forecast: false };
    const f = forecast[active - forecastFrom];
    return f ? { point: f, forecast: true } : null;
  })();

  const lastActual = points.length ? points[points.length - 1] : null;
  const lastForecast = forecast.length > 1 ? forecast[forecast.length - 1] : null;
  const showForecast = !!lastForecast && lastForecast.value !== lastActual?.value;

  return (
    <View style={{ gap: space.sm }}>
      {/* Two series: a legend, so identity never rests on color alone. */}
      {showForecast ? (
        <Row style={{ gap: space.lg }}>
          <LegendKey color={ACTUAL} label={labels.actual} />
          <LegendKey color={FORECAST} label={labels.forecast} />
        </Row>
      ) : null}
      <View
        accessible
        accessibilityLabel={accessibilityLabel}
        style={{ height: HEIGHT }}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => true}
        onResponderGrant={pick}
        onResponderMove={pick}
        onResponderRelease={() => setActive(null)}
        onResponderTerminate={() => setActive(null)}>
        {width ? (
          <>
            {/* Recessive hairline grid with clean y labels. */}
            {[0, max / 2, max].map((v) => (
              <View key={v} pointerEvents="none">
                <View
                  style={{
                    position: 'absolute',
                    left: LEFT,
                    width: plotW,
                    top: y(v),
                    height: 1,
                    backgroundColor: th.line,
                  }}
                />
                <Txt
                  variant="caption"
                  muted
                  style={{
                    position: 'absolute',
                    left: 0,
                    width: LEFT - 6,
                    top: y(v) - 9,
                    textAlign: 'right',
                  }}>
                  {compact(v)}
                </Txt>
              </View>
            ))}

            {ticks.map((tk) => (
              <Txt
                key={tk.index}
                variant="caption"
                muted
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: HEIGHT - BOTTOM + 4,
                  left: x(tk.index) - 30,
                  width: 60,
                  textAlign: 'center',
                  textTransform: 'capitalize',
                }}>
                {tk.label}
              </Txt>
            ))}

            {showForecast ? (
              <Line points={forecast} from={forecastFrom} x={x} y={y} color={FORECAST} />
            ) : null}
            <Line points={points} from={0} x={x} y={y} color={ACTUAL} />

            {showForecast && active === null ? (
              <>
                <Dot
                  cx={x(forecastFrom + forecast.length - 1)}
                  cy={y(lastForecast.value)}
                  color={FORECAST}
                  ring={th.surface}
                />
                <EndLabel
                  cx={x(forecastFrom + forecast.length - 1)}
                  cy={y(lastForecast.value)}
                  width={width}
                  text={`≈ ${compact(lastForecast.value)} ${unit}`}
                  muted
                />
              </>
            ) : null}
            {lastActual ? (
              <>
                <Dot
                  cx={x(points.length - 1)}
                  cy={y(lastActual.value)}
                  color={ACTUAL}
                  ring={th.surface}
                />
                {active === null ? (
                  <EndLabel
                    cx={x(points.length - 1)}
                    cy={y(lastActual.value)}
                    width={width}
                    text={`${compact(lastActual.value)} ${unit}`}
                    // The forecast leaves this point upward: label below it, to the right.
                    side={showForecast ? 'below' : 'above'}
                  />
                ) : null}
              </>
            ) : null}

            {readOut && active !== null ? (
              <>
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: x(active),
                    top: TOP,
                    height: plotH,
                    width: 1,
                    backgroundColor: th.textMuted,
                  }}
                />
                <Dot
                  cx={x(active)}
                  cy={y(readOut.point.value)}
                  color={readOut.forecast ? FORECAST : ACTUAL}
                  ring={th.surface}
                />
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: Math.min(Math.max(0, x(active) - 110), width - 220),
                    width: 220,
                    alignItems: 'center',
                  }}>
                  <Txt variant="label">
                    {readOut.point.label}: {readOut.forecast ? '≈ ' : ''}
                    {compact(readOut.point.value)} {unit}
                  </Txt>
                </View>
              </>
            ) : null}
          </>
        ) : null}
      </View>
    </View>
  );
}

/** 2px line: one rotated view per segment, starting at slot `from`. */
function Line({
  points,
  from,
  x,
  y,
  color,
}: {
  points: ChartPoint[];
  from: number;
  x: (i: number) => number;
  y: (v: number) => number;
  color: string;
}) {
  return points.slice(1).map((p, k) => {
    const x1 = x(from + k);
    const y1 = y(points[k].value);
    const x2 = x(from + k + 1);
    const y2 = y(p.value);
    const len = Math.hypot(x2 - x1, y2 - y1);
    return (
      <View
        key={k}
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (x1 + x2) / 2 - len / 2,
          top: (y1 + y2) / 2 - 1,
          width: len + 1,
          height: 2,
          borderRadius: 1,
          backgroundColor: color,
          transform: [{ rotate: `${Math.atan2(y2 - y1, x2 - x1)}rad` }],
        }}
      />
    );
  });
}

/** A line's last value, above its end (or below and right of it), kept inside the chart. */
function EndLabel({
  cx,
  cy,
  width,
  text,
  muted,
  side = 'above',
}: {
  cx: number;
  cy: number;
  width: number;
  text: string;
  muted?: boolean;
  side?: 'above' | 'below';
}) {
  return (
    <Txt
      variant="label"
      muted={muted}
      pointerEvents="none"
      style={
        side === 'below'
          ? {
              position: 'absolute',
              left: Math.min(cx + 10, width - 120),
              width: 120,
              top: cy + 6,
            }
          : {
              position: 'absolute',
              left: Math.min(Math.max(0, cx - 60), width - 120),
              width: 120,
              textAlign: 'center',
              top: Math.max(0, cy - 34),
            }
      }>
      {text}
    </Txt>
  );
}

/** 14px marker with a 2px surface ring, so it reads where it sits on a line. */
function Dot({ cx, cy, color, ring }: { cx: number; cy: number; color: string; ring: string }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: cx - 7,
        top: cy - 7,
        width: 14,
        height: 14,
        borderRadius: 7,
        borderWidth: 2,
        borderColor: ring,
        backgroundColor: color,
      }}
    />
  );
}

function LegendKey({ color, label }: { color: string; label: string }) {
  return (
    <Row style={{ gap: 6 }}>
      <View style={{ width: 16, height: 2, borderRadius: 1, backgroundColor: color }} />
      <Txt variant="caption" muted>
        {label}
      </Txt>
    </Row>
  );
}

import { createContext, useContext, type ReactNode } from 'react';

/**
 * Brand palette taken from interski.ro (CSS custom properties --c-*).
 * Navy + lime is also the highest-contrast pair we have, which matters
 * for instructors reading the phone outside in snow glare.
 */
export const palette = {
  navy: '#05151b',
  navy2: '#0b222b',
  navy3: '#133340',
  lime: '#d7ff00',
  white: '#ffffff',
  snow: '#f1f4f3',
  snow2: '#e3e9e7',
  ok: '#3ddc84',
  okInk: '#1f8f4e',
  error: '#ff5a4f',
  errorInk: '#c4281f',
  amber: '#ffc83d',
  amberInk: '#8a5a00',
} as const;

/** A client's level in the colour of the piste they can ski, as on the signs. White text on each. */
export const piste = {
  first: '#1f8f4e',
  beginner: '#1766c2',
  intermediate: '#c4281f',
  advanced: '#05151b',
  /** Level not known: untouched snow with a hint of the brand's lime. Navy text. */
  unset: '#e6f2a6',
} as const;

export const fonts = {
  regular: 'Archivo_400Regular',
  semibold: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
  black: 'Archivo_900Black',
} as const;

export type Theme = {
  name: 'indoor' | 'outdoor';
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  line: string;
  primary: string;
  onPrimary: string;
  accent: string;
  onAccent: string;
  danger: string;
  success: string;
  warning: string;
  /** Minimum height of anything tappable. Outdoor is sized for gloves. */
  touch: number;
  /** Multiplier for all text sizes. */
  fontScale: number;
  radius: number;
};

/** Reception (admin): indoors, desk or tablet, dense information. */
export const indoor: Theme = {
  name: 'indoor',
  bg: palette.snow,
  surface: palette.white,
  surfaceAlt: palette.snow2,
  text: palette.navy,
  textMuted: 'rgba(5,21,27,0.72)',
  line: 'rgba(5,21,27,0.14)',
  primary: palette.navy,
  onPrimary: palette.white,
  accent: palette.lime,
  onAccent: palette.navy,
  danger: palette.errorInk,
  success: palette.okInk,
  warning: palette.amberInk,
  touch: 48,
  fontScale: 1,
  radius: 12,
};

/**
 * Instructors: outside, cold, gloves, bright snow.
 * Dark navy background (less glare, saves battery in the cold), white text,
 * lime for the one thing to press, oversized type and touch targets.
 */
export const outdoor: Theme = {
  name: 'outdoor',
  bg: palette.navy,
  surface: palette.navy2,
  surfaceAlt: palette.navy3,
  text: palette.white,
  textMuted: 'rgba(255,255,255,0.82)',
  line: 'rgba(255,255,255,0.24)',
  primary: palette.lime,
  onPrimary: palette.navy,
  accent: palette.lime,
  onAccent: palette.navy,
  danger: palette.error,
  success: palette.ok,
  warning: palette.amber,
  touch: 72,
  fontScale: 1.25,
  radius: 18,
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

const ThemeContext = createContext<Theme>(indoor);

export function ThemeProvider({ theme, children }: { theme: Theme; children: ReactNode }) {
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

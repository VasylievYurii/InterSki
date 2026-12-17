import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { saveMyLanguage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Lang } from '@/lib/types';

import { en, type StringKey } from './en';
import { ro } from './ro';

export type { StringKey };
export type Vars = Record<string, string | number>;
export type Translate = (key: StringKey, vars?: Vars) => string;

const DICTS: Record<Lang, Record<StringKey, string>> = { en, ro };

export const LANGUAGES: { code: Lang; label: string }[] = [
  { code: 'ro', label: 'Română' },
  { code: 'en', label: 'English' },
];

/** "{n}" is the value; "{n|lesson|lessons}" is the word that goes with it: the first for 1. */
export function translate(lang: Lang, key: StringKey, vars?: Vars) {
  const s = DICTS[lang][key] ?? en[key];
  if (!vars) return s;
  return s.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (m, k: string, one?: string, many?: string) => {
    if (!(k in vars)) return m;
    if (one === undefined) return String(vars[k]);
    return (Number(vars[k]) === 1 ? one : many) ?? m;
  });
}

/** BCP 47 locale for dates and numbers. */
export const localeOf = (lang: Lang) => (lang === 'ro' ? 'ro-RO' : 'en-GB');

/** Romanian phones get Romanian, everyone else English, until the user picks a language. */
function deviceLang(): Lang {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('ro') ? 'ro' : 'en';
  } catch {
    return 'en';
  }
}

type I18nValue = {
  lang: Lang;
  locale: string;
  t: Translate;
  setLang: (lang: Lang) => void;
};

const I18nContext = createContext<I18nValue | null>(null);

/**
 * The language lives on the user's profile (users/{uid}.language), so it follows
 * them across devices and the push function writes to them in the same language.
 * Before sign-in, the device language is used.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [localLang, setLocalLang] = useState<Lang>(deviceLang);
  const lang = profile?.language ?? localLang;

  // First sign-in on an account without a saved language: keep what is on screen.
  const profileId = profile?.id;
  const hasLang = !!profile?.language;
  useEffect(() => {
    if (profileId && !hasLang) saveMyLanguage(localLang).catch(() => {});
  }, [profileId, hasLang, localLang]);

  const setLang = useCallback(
    (next: Lang) => {
      setLocalLang(next);
      if (profileId) saveMyLanguage(next).catch(() => {});
    },
    [profileId],
  );

  const value = useMemo<I18nValue>(
    () => ({ lang, locale: localeOf(lang), t: (key, vars) => translate(lang, key, vars), setLang }),
    [lang, setLang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

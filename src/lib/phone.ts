// Phone numbers: checked against libphonenumber's full metadata ("max": real number
// patterns per country, not only lengths). Numbers without a country code are read
// as Romanian; foreign guests need +<code> (or 00<code>).
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';

import { COUNTRY_NAMES } from '@/constants/countries';
import type { Lang } from '@/lib/types';

export const DEFAULT_COUNTRY = 'RO';

/** Valid number → international format ("+40 712 345 678"), the form we store. Else null. */
export function normalizePhone(input: string): string | null {
  const s = input.trim().replace(/^00/, '+');
  if (!s) return null;
  const p = parsePhoneNumberFromString(s, DEFAULT_COUNTRY);
  return p?.isValid() ? p.formatInternational() : null;
}

const countries = new Map<string, CountryCode | null>();

/** "DE" for a +49 number; null for a wrong or international one. */
export function phoneCountryCode(phone: string): CountryCode | null {
  let code = countries.get(phone);
  if (code === undefined) {
    const p = parsePhoneNumberFromString(phone.trim().replace(/^00/, '+'), DEFAULT_COUNTRY);
    code = (p?.isValid() && p.country) || null;
    countries.set(phone, code);
  }
  return code;
}

/** "Germany" for a +49 number, in the app's language; null for a wrong or international one. */
export function phoneCountry(phone: string, lang: Lang): string | null {
  const code = phoneCountryCode(phone);
  return code ? COUNTRY_NAMES[code][lang] : null;
}

export const isValidPhone = (input: string) => normalizePhone(input) !== null;

/** '' for an empty optional number, null for a wrong one, else the normalized number. */
export const optionalPhone = (v: string) => (v.trim() ? normalizePhone(v) : '');

/** For tel: links: + and digits only. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Opens a WhatsApp chat with the number (app if installed, else the website). */
export const whatsappHref = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

/** The number to message on WhatsApp: the phone itself, a separate one, or ''. */
export const whatsappOf = (p: { phone?: string; phoneOnWhatsApp?: boolean; whatsapp?: string }) =>
  (p.phoneOnWhatsApp ? p.phone : p.whatsapp) || '';

/**
 * Search by phone regardless of spaces, dashes or a leading 0:
 * "0712 345" finds "+40 712 345 678".
 */
export function phoneMatches(phone: string, query: string) {
  const q = query.replace(/\D/g, '').replace(/^0+/, '');
  return q.length >= 3 && phone.replace(/\D/g, '').includes(q);
}

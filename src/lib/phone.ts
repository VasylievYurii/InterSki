// Phone numbers: checked against libphonenumber's full metadata ("max": real number
// patterns per country, not only lengths). Numbers without a country code are read
// as Romanian; foreign guests need +<code> (or 00<code>).
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export const DEFAULT_COUNTRY = 'RO';

/** Valid number → international format ("+40 712 345 678"), the form we store. Else null. */
export function normalizePhone(input: string): string | null {
  const s = input.trim().replace(/^00/, '+');
  if (!s) return null;
  const p = parsePhoneNumberFromString(s, DEFAULT_COUNTRY);
  return p?.isValid() ? p.formatInternational() : null;
}

export const isValidPhone = (input: string) => normalizePhone(input) !== null;

/** For tel: links: + and digits only. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/**
 * Search by phone regardless of spaces, dashes or a leading 0:
 * "0712 345" finds "+40 712 345 678".
 */
export function phoneMatches(phone: string, query: string) {
  const q = query.replace(/\D/g, '').replace(/^0+/, '');
  return q.length >= 3 && phone.replace(/\D/g, '').includes(q);
}

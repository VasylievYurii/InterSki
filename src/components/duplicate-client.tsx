import { useMemo, useState } from 'react';

import { Button, Card, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { fullName, type Client } from '@/lib/types';
import { useTheme } from '@/theme';

const digits = (phone: string) => phone.replace(/\D/g, '');

/**
 * Clients who already have this phone or email. Staff must say whether the new client is one of
 * them or someone else (families share a phone): until then `undecided` is true, don't save.
 * @param phone the typed number, normalized; null while it isn't a whole number yet
 */
export function useDuplicates(clients: Client[], phone: string | null, email: string) {
  /** Staff said the new client is none of these. */
  const [othersThan, setOthersThan] = useState<string[]>([]);
  const mail = email.trim().toLowerCase();
  const matches = useMemo(
    () =>
      clients.filter(
        (c) =>
          (!!phone && digits(c.phone) === digits(phone)) ||
          (!!mail && c.email?.trim().toLowerCase() === mail),
      ),
    [clients, phone, mail],
  );
  return {
    matches,
    undecided: matches.some((c) => !othersThan.includes(c.id)),
    someoneElse: () => setOthersThan(matches.map((c) => c.id)),
  };
}

/** The question under a new client's form; nothing while there is no match. */
export function DuplicateClient({
  matches,
  undecided,
  someoneElse,
  onSame,
}: ReturnType<typeof useDuplicates> & {
  /** It is this client, already in the list. */
  onSame: (c: Client) => void;
}) {
  const { t } = useI18n();
  const th = useTheme();
  if (!matches.length) return null;
  if (!undecided) {
    return (
      <Txt variant="caption" muted testID="duplicate-linked">
        {t('dup_willLink', { names: matches.map(fullName).join(', ') })}
      </Txt>
    );
  }
  return (
    <Card style={{ borderColor: th.warning, borderWidth: 2 }}>
      <Txt variant="label" color={th.warning} accessibilityRole="alert">
        {t('dup_title')}
      </Txt>
      {matches.map((c) => (
        <Button
          key={c.id}
          title={t('dup_same', { name: fullName(c) })}
          kind="secondary"
          onPress={() => onSame(c)}
          testID={`duplicate-${c.id}`}
        />
      ))}
      <Button
        title={t('dup_other')}
        kind="ghost"
        onPress={someoneElse}
        testID="duplicate-someone-else"
      />
      <Txt variant="caption" muted>
        {t('dup_hint')}
      </Txt>
    </Card>
  );
}

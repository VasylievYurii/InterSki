import { Button, Logo, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';

/** Signed in, but there is no active users/{uid} profile for this account. */
export default function NoAccess() {
  const { user, signOut } = useAuth();
  const { t } = useI18n();
  return (
    <Screen contentStyle={{ maxWidth: 440, flexGrow: 1, justifyContent: 'center' }}>
      <Logo height={48} />
      <Txt variant="title">{t('noAccess_title')}</Txt>
      <Txt muted>{t('noAccess_text', { email: user?.email ?? '' })}</Txt>
      <Button title={t('signOut')} kind="secondary" onPress={signOut} />
    </Screen>
  );
}

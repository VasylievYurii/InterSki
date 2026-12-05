import { Button, Logo, Screen, Txt } from '@/components/ui';
import { useAuth } from '@/lib/auth';

/** Signed in, but there is no active users/{uid} profile for this account. */
export default function NoAccess() {
  const { user, signOut } = useAuth();
  return (
    <Screen contentStyle={{ maxWidth: 440, flexGrow: 1, justifyContent: 'center' }}>
      <Logo height={48} />
      <Txt variant="title">Немає доступу</Txt>
      <Txt muted>
        Акаунт {user?.email} не налаштований або вимкнений. Зверніться до адміністратора.
      </Txt>
      <Button title="Вийти" kind="secondary" onPress={signOut} />
    </Screen>
  );
}

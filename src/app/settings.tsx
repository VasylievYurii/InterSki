import { MyEarnings } from '@/components/my-earnings';
import { Button, Card, Chip, Row, Screen, Txt } from '@/components/ui';
import { LANGUAGES, useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { fullName, roleLabelKey } from '@/lib/types';

/** Per-user settings for every role: language and sign-out; instructors also see today's earnings. */
export default function Settings() {
  const { profile, signOut } = useAuth();
  const { t, lang, setLang } = useI18n();

  return (
    <Screen edges={['left', 'right', 'bottom']} contentStyle={{ maxWidth: 560 }}>
      <Card>
        <Txt variant="caption" muted>
          {t('settings_signedInAs')}
        </Txt>
        <Txt variant="heading">{profile ? fullName(profile) : ''}</Txt>
        <Txt muted>{profile ? t(roleLabelKey(profile)) : ''}</Txt>
        <Txt muted>{profile?.email}</Txt>
      </Card>

      {profile?.role === 'instructor' ? <MyEarnings profile={profile} /> : null}

      <Txt variant="heading">{t('settings_language')}</Txt>
      <Row>
        {LANGUAGES.map((l) => (
          <Chip
            key={l.code}
            label={l.label}
            selected={l.code === lang}
            onPress={() => setLang(l.code)}
            testID={`lang-${l.code}`}
          />
        ))}
      </Row>

      <Button title={t('signOut')} kind="secondary" onPress={signOut} testID="sign-out" />
    </Screen>
  );
}

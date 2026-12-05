import { signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Button, Chip, ErrorText, Field, Logo, Row, Screen, Txt } from '@/components/ui';
import { LANGUAGES, useI18n } from '@/i18n';
import { auth } from '@/lib/firebase';
import { isFirebaseConfigured } from '@/lib/firebase-config';
import { googleSignInAvailable, signInWithGoogle } from '@/lib/google-signin';
import { space } from '@/theme';

export default function SignIn() {
  const { t, lang, setLang } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch {
      setError(t('signIn_wrong'));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setGoogleBusy(true);
    setError(null);
    const r = await signInWithGoogle();
    setGoogleBusy(false);
    if (r.ok || r.reason === 'cancelled') return;
    setError(
      r.reason === 'noAccount'
        ? t('signIn_googleNoAccount', { email: r.email ?? '' })
        : r.reason === 'passwordAccount'
          ? t('signIn_googlePassword')
          : r.reason === 'popupBlocked'
            ? t('signIn_googleBlocked')
            : t('signIn_googleFailed'),
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen contentStyle={{ maxWidth: 440, flexGrow: 1, justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', gap: space.md, marginBottom: space.lg }}>
          <Logo height={56} />
          <Txt variant="title">{t('signIn_title')}</Txt>
          <Row>
            {LANGUAGES.map((l) => (
              <Chip key={l.code} label={l.label} selected={l.code === lang} onPress={() => setLang(l.code)} />
            ))}
          </Row>
        </View>
        {!isFirebaseConfigured ? (
          <ErrorText text={t('signIn_notConfigured')} />
        ) : null}
        <Field
          label={t('email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          testID="email"
        />
        <Field
          label={t('signIn_password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
          onSubmitEditing={submit}
          testID="password"
        />
        <ErrorText text={error} />
        <Button
          title={t('signIn_submit')}
          onPress={submit}
          loading={busy}
          disabled={!email || !password || !isFirebaseConfigured}
          testID="sign-in"
        />
        {googleSignInAvailable ? (
          <>
            <Txt variant="caption" muted style={{ textAlign: 'center' }}>
              {t('signIn_or')}
            </Txt>
            <Button
              title={t('signIn_google')}
              kind="secondary"
              onPress={google}
              loading={googleBusy}
              disabled={!isFirebaseConfigured}
              testID="sign-in-google"
            />
          </>
        ) : null}
        <Txt variant="caption" muted style={{ textAlign: 'center' }}>
          {t('signIn_hint')}
        </Txt>
      </Screen>
    </KeyboardAvoidingView>
  );
}

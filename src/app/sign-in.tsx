import { signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Button, ErrorText, Field, Logo, Screen, Txt } from '@/components/ui';
import { auth } from '@/lib/firebase';
import { isFirebaseConfigured } from '@/lib/firebase-config';
import { space } from '@/theme';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch {
      setError('Невірний email або пароль');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen contentStyle={{ maxWidth: 440, flexGrow: 1, justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', gap: space.md, marginBottom: space.lg }}>
          <Logo height={56} />
          <Txt variant="title">Розклад занять</Txt>
        </View>
        {!isFirebaseConfigured ? (
          <ErrorText text="Firebase ще не налаштовано: заповніть .env (див. README)." />
        ) : null}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          testID="email"
        />
        <Field
          label="Пароль"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
          onSubmitEditing={submit}
          testID="password"
        />
        <ErrorText text={error} />
        <Button
          title="Увійти"
          onPress={submit}
          loading={busy}
          disabled={!email || !password || !isFirebaseConfigured}
          testID="sign-in"
        />
        <Txt variant="caption" muted style={{ textAlign: 'center' }}>
          Акаунти створює адміністратор у розділі «Команда».
        </Txt>
      </Screen>
    </KeyboardAvoidingView>
  );
}

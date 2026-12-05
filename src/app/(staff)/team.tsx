import { useState } from 'react';

import { Button, Card, Chip, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { createStaffAccount, updateStaff } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useStaff } from '@/lib/hooks';
import { fullName, type Role } from '@/lib/types';

const ROLE_LABEL: Record<Role, string> = { instructor: 'Інструктор', admin: 'Адміністратор', boss: 'Шеф' };

const EMPTY = { firstName: '', lastName: '', phone: '', email: '', password: '', hourlyRate: '' };

export default function Team() {
  const { profile, signOut } = useAuth();
  const staff = useStaff();
  const [role, setRole] = useState<Role>('instructor');
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof EMPTY) => (v: string) => setForm({ ...form, [k]: v });

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      await createStaffAccount({
        role,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        email: form.email,
        password: form.password,
        hourlyRate: role === 'instructor' && form.hourlyRate ? Number(form.hourlyRate) : undefined,
      });
      setForm(EMPTY);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['left', 'right']}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt muted>
          Ви увійшли як {profile ? fullName(profile) : ''} ({profile ? ROLE_LABEL[profile.role] : ''})
        </Txt>
        <Button title="Вийти" kind="secondary" onPress={signOut} />
      </Row>

      <Card>
        <Txt variant="heading">Новий акаунт</Txt>
        <Row>
          {(['instructor', 'admin', 'boss'] as Role[]).map((r) => (
            <Chip key={r} label={ROLE_LABEL[r]} selected={r === role} onPress={() => setRole(r)} />
          ))}
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          <Field label="Ім'я" value={form.firstName} onChangeText={set('firstName')} />
          <Field label="Прізвище" value={form.lastName} onChangeText={set('lastName')} />
          <Field label="Телефон" value={form.phone} keyboardType="phone-pad" onChangeText={set('phone')} />
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          <Field label="Email (логін)" value={form.email} autoCapitalize="none" keyboardType="email-address" onChangeText={set('email')} />
          <Field label="Тимчасовий пароль (мін. 6)" value={form.password} onChangeText={set('password')} />
          {role === 'instructor' ? (
            <Field label="Оплата інструктору, lei/год" value={form.hourlyRate} keyboardType="numeric" onChangeText={set('hourlyRate')} />
          ) : null}
        </Row>
        <ErrorText text={error} />
        <Button
          title="Створити"
          onPress={add}
          loading={busy}
          disabled={!form.firstName.trim() || !form.email.trim() || form.password.length < 6}
        />
      </Card>

      <ErrorText text={staff.error} />
      {staff.data.map((u) => (
        <Card key={u.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="label">{fullName(u)}</Txt>
            <Txt muted>{ROLE_LABEL[u.role]}</Txt>
          </Row>
          <Txt muted>
            {u.phone} · {u.email}
            {u.role === 'instructor' && u.hourlyRate ? ` · ${u.hourlyRate} lei/год` : ''}
          </Txt>
          <Txt variant="caption" muted>
            {u.pushTokens?.length ? 'Сповіщення увімкнені' : 'Сповіщення ще не увімкнені'}
            {u.active ? '' : ' · ВИМКНЕНО'}
          </Txt>
          {u.id !== profile?.id ? (
            <Button
              title={u.active ? 'Вимкнути доступ' : 'Увімкнути доступ'}
              kind={u.active ? 'danger' : 'secondary'}
              onPress={() => updateStaff(u.id, { active: !u.active }).catch((e) => setError(String(e)))}
            />
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

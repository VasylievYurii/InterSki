import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { PhoneField } from '@/components/phone-field';
import { Button, Card, Chip, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { createStaffAccount, updateStaff } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useStaff } from '@/lib/hooks';
import { normalizePhone } from '@/lib/phone';
import { describePresence, presenceOf, useNow, type Presence } from '@/lib/presence';
import { fullName, type Role } from '@/lib/types';
import { useTheme } from '@/theme';

const EMPTY = { firstName: '', lastName: '', phone: '', email: '', password: '', hourlyRate: '' };

export default function Team() {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const staff = useStaff();
  const now = useNow();
  const [role, setRole] = useState<Role>('instructor');
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof EMPTY) => (v: string) => setForm({ ...form, [k]: v });

  const onlineInstructors = useMemo(
    () => staff.instructors.filter((u) => u.active && presenceOf(u, now).online),
    [staff.instructors, now],
  );

  // Phone is optional for staff, but if given it must be a real number.
  const phone = form.phone.trim() ? normalizePhone(form.phone) : '';

  const add = async () => {
    if (phone === null) return;
    setBusy(true);
    setError(null);
    try {
      await createStaffAccount({
        role,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone,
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
      <Card>
        <Txt variant="heading">{t('team_onlineNow')}</Txt>
        {onlineInstructors.length === 0 ? (
          <Txt muted>{t('team_nobodyOnline')}</Txt>
        ) : (
          <Row>
            {onlineInstructors.map((u) => (
              <Row key={u.id} style={{ gap: 6 }}>
                <PresenceDot presence={{ online: true }} />
                <Txt variant="label">{fullName(u)}</Txt>
              </Row>
            ))}
          </Row>
        )}
      </Card>

      <Card>
        <Txt variant="heading">{t('team_newAccount')}</Txt>
        <Row>
          {(['instructor', 'admin'] as Role[]).map((r) => (
            <Chip key={r} label={t(`role_${r}`)} selected={r === role} onPress={() => setRole(r)} />
          ))}
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          <Field label={t('firstName')} value={form.firstName} onChangeText={set('firstName')} />
          <Field label={t('lastName')} value={form.lastName} onChangeText={set('lastName')} />
          <PhoneField value={form.phone} onChangeText={set('phone')} />
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          <Field label={t('team_loginEmail')} value={form.email} autoCapitalize="none" keyboardType="email-address" onChangeText={set('email')} />
          <Field label={t('team_tempPassword')} value={form.password} onChangeText={set('password')} />
          {role === 'instructor' ? (
            <Field label={t('team_hourlyRate')} value={form.hourlyRate} keyboardType="numeric" onChangeText={set('hourlyRate')} />
          ) : null}
        </Row>
        <ErrorText text={error} />
        <Button
          title={t('create')}
          onPress={add}
          loading={busy}
          disabled={!form.firstName.trim() || !form.email.trim() || form.password.length < 6 || phone === null}
        />
      </Card>

      <ErrorText text={staff.error} />
      {staff.data.map((u) => {
        const presence = presenceOf(u, now);
        const isMe = u.id === profile?.id;
        return (
          <Card key={u.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt variant="label">{fullName(u)}</Txt>
              <Txt muted>{t(`role_${u.role}`)}</Txt>
            </Row>
            {!isMe ? (
              <Row style={{ gap: 6 }}>
                <PresenceDot presence={presence} />
                <Txt variant="caption" muted={!presence.online}>
                  {describePresence(presence, now, t, locale)}
                </Txt>
              </Row>
            ) : null}
            <Txt muted>
              {u.phone} · {u.email}
              {u.role === 'instructor' && u.hourlyRate ? ` · ${t('team_perHour', { n: u.hourlyRate })}` : ''}
            </Txt>
            <Txt variant="caption" muted>
              {u.pushTokens?.length ? t('team_pushOn') : t('team_pushOff')}
              {u.active ? '' : ` · ${t('team_disabled')}`}
            </Txt>
            {!isMe && !u.owner ? (
              <Button
                title={u.active ? t('team_disable') : t('team_enable')}
                kind={u.active ? 'danger' : 'secondary'}
                onPress={() => updateStaff(u.id, { active: !u.active }).catch((e) => setError(String(e)))}
              />
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}

function PresenceDot({ presence }: { presence: Presence }) {
  const t = useTheme();
  return (
    <View
      style={{
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: presence.online ? t.success : t.line,
      }}
    />
  );
}

import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { PhoneField } from '@/components/phone-field';
import { Button, Card, Checkbox, Chip, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { createStaffAccount, updateStaff } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useStaff } from '@/lib/hooks';
import { normalizePhone } from '@/lib/phone';
import { describePresence, presenceOf, useNow, type Presence } from '@/lib/presence';
import { fullName, roleLabelKey, type Role, type UserProfile } from '@/lib/types';
import { space, useTheme } from '@/theme';

const EMPTY = {
  firstName: '',
  lastName: '',
  phone: '',
  whatsapp: '',
  email: '',
  password: '',
  payPercent: '',
};

/** Instructor's share: undefined when empty, null when not 0–100, else the number ("27,5" works). */
const parsePercent = (v: string) => {
  if (!v.trim()) return undefined;
  const n = Number(v.trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
};

/** '' for an empty optional number, null for a wrong one, else the normalized number. */
const optionalPhone = (v: string) => (v.trim() ? normalizePhone(v) : '');

export default function Team() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const staff = useStaff();
  const now = useNow();
  const [role, setRole] = useState<Role>('instructor');
  const [form, setForm] = useState(EMPTY);
  const [onWhatsApp, setOnWhatsApp] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof EMPTY) => (v: string) => setForm({ ...form, [k]: v });

  const onlineInstructors = useMemo(
    () => staff.instructors.filter((u) => u.active && presenceOf(u, now).online),
    [staff.instructors, now],
  );

  // Phone is optional for staff, but if given it must be a real number.
  const phone = optionalPhone(form.phone);
  const whatsapp = !phone || onWhatsApp ? '' : optionalPhone(form.whatsapp);
  const percent = role === 'instructor' ? parsePercent(form.payPercent) : undefined;

  const add = async () => {
    if (phone === null || whatsapp === null || percent === null) return;
    setBusy(true);
    setError(null);
    try {
      await createStaffAccount({
        role,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone,
        phoneOnWhatsApp: !!phone && onWhatsApp,
        whatsapp,
        email: form.email,
        password: form.password,
        payPercent: role === 'instructor' ? (percent ?? undefined) : undefined,
      });
      setForm(EMPTY);
      setOnWhatsApp(true);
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
        <WhatsAppFields
          phone={form.phone}
          onWhatsApp={onWhatsApp}
          setOnWhatsApp={setOnWhatsApp}
          whatsapp={form.whatsapp}
          setWhatsapp={set('whatsapp')}
        />
        <Row style={{ alignItems: 'flex-start' }}>
          <Field
            label={t('team_loginEmail')}
            value={form.email}
            autoCapitalize="none"
            keyboardType="email-address"
            onChangeText={set('email')}
          />
          <Field
            label={t('team_tempPassword')}
            value={form.password}
            onChangeText={set('password')}
          />
          {role === 'instructor' ? (
            <Field
              label={t('team_payPercent')}
              value={form.payPercent}
              keyboardType="numeric"
              onChangeText={set('payPercent')}
            />
          ) : null}
        </Row>
        <Row>
          <ErrorText text={percent === null ? t('team_percentInvalid') : null} />
        </Row>
        <ErrorText text={error} />
        <Button
          title={t('create')}
          onPress={add}
          loading={busy}
          disabled={
            !form.firstName.trim() ||
            !form.email.trim() ||
            form.password.length < 6 ||
            phone === null ||
            whatsapp === null ||
            percent === null
          }
        />
      </Card>

      <ErrorText text={staff.error} />
      {staff.data.map((u) => (
        <StaffCard key={u.id} user={u} isMe={u.id === profile?.id} now={now} onError={setError} />
      ))}
    </Screen>
  );
}

/** "This number is on WhatsApp", or a separate WhatsApp number when it isn't. */
function WhatsAppFields({
  phone,
  onWhatsApp,
  setOnWhatsApp,
  whatsapp,
  setWhatsapp,
}: {
  phone: string;
  onWhatsApp: boolean;
  setOnWhatsApp: (v: boolean) => void;
  whatsapp: string;
  setWhatsapp: (v: string) => void;
}) {
  const { t } = useI18n();
  if (!phone.trim()) return null;
  return (
    <>
      <Checkbox label={t('team_phoneOnWhatsApp')} checked={onWhatsApp} onChange={setOnWhatsApp} />
      {!onWhatsApp ? (
        <Row style={{ alignItems: 'flex-start' }}>
          <PhoneField label={t('team_whatsapp')} value={whatsapp} onChangeText={setWhatsapp} />
        </Row>
      ) : null}
    </>
  );
}

function StaffCard({
  user: u,
  isMe,
  now,
  onError,
}: {
  user: UserProfile;
  isMe: boolean;
  now: number;
  onError: (e: string | null) => void;
}) {
  const th = useTheme();
  const { t, locale } = useI18n();
  const presence = presenceOf(u, now);
  const [editing, setEditing] = useState(false);
  // Other staff can't touch the owner's account (firestore.rules); the owner can edit their own.
  const canEdit = isMe || !u.owner;
  const whatsappNumber = u.phoneOnWhatsApp ? u.phone : u.whatsapp;

  // Tap the card to edit it; while editing, taps go to the form instead.
  return (
    <Pressable
      disabled={!canEdit || editing}
      onPress={() => setEditing(true)}
      accessibilityRole={canEdit && !editing ? 'button' : undefined}
      accessibilityHint={canEdit && !editing ? t('team_tapToEdit') : undefined}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="label">{fullName(u)}</Txt>
          <Txt muted>{t(roleLabelKey(u))}</Txt>
        </Row>
        {!isMe ? (
          <Row style={{ gap: 6 }}>
            <PresenceDot presence={presence} />
            <Txt variant="caption" muted={!presence.online}>
              {describePresence(presence, now, t, locale)}
            </Txt>
          </Row>
        ) : null}

        {editing ? (
          <EditStaff user={u} isMe={isMe} onDone={() => setEditing(false)} onError={onError} />
        ) : (
          <>
            <View style={{ gap: 2 }}>
              {u.phone ? (
                <Row style={{ gap: 6 }}>
                  <Txt muted>{u.phone}</Txt>
                  {u.phoneOnWhatsApp ? (
                    <Ionicons
                      name="logo-whatsapp"
                      size={16}
                      color={th.success}
                      accessibilityLabel="WhatsApp"
                    />
                  ) : null}
                </Row>
              ) : null}
              {whatsappNumber && !u.phoneOnWhatsApp ? (
                <Txt muted>{t('team_whatsappShort', { phone: whatsappNumber })}</Txt>
              ) : null}
              <Txt muted>{u.email}</Txt>
              {u.role === 'instructor' && u.payPercent ? (
                <Txt muted>{t('team_percent', { n: u.payPercent })}</Txt>
              ) : null}
            </View>
            <Txt variant="caption" muted>
              {u.pushTokens?.length ? t('team_pushOn') : t('team_pushOff')}
              {u.active ? '' : ` · ${t('team_disabled')}`}
            </Txt>
          </>
        )}
      </Card>
    </Pressable>
  );
}

/** Staff edits a team member. The login email lives in Firebase Auth, so it stays as it is. */
function EditStaff({
  user: u,
  isMe,
  onDone,
  onError,
}: {
  user: UserProfile;
  isMe: boolean;
  onDone: () => void;
  onError: (e: string | null) => void;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    firstName: u.firstName,
    lastName: u.lastName,
    phone: u.phone ?? '',
    whatsapp: u.whatsapp ?? '',
    payPercent: u.payPercent ? String(u.payPercent) : '',
  });
  const [role, setRole] = useState<Role>(u.role);
  const [onWhatsApp, setOnWhatsApp] = useState(u.phoneOnWhatsApp ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v });

  const phone = optionalPhone(form.phone);
  const whatsapp = !phone || onWhatsApp ? '' : optionalPhone(form.whatsapp);
  const percent = role === 'instructor' ? parsePercent(form.payPercent) : undefined;

  const save = async () => {
    if (phone === null || whatsapp === null || percent === null) return;
    setBusy(true);
    setError(null);
    try {
      await updateStaff(u.id, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone,
        phoneOnWhatsApp: !!phone && onWhatsApp,
        whatsapp,
        role,
        ...(percent !== undefined ? { payPercent: percent } : {}),
      });
      onDone();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: space.md }}>
      {/* Changing your own role could lock you out of the staff screens. */}
      {!isMe ? (
        <Row>
          {(['instructor', 'admin'] as Role[]).map((r) => (
            <Chip key={r} label={t(`role_${r}`)} selected={r === role} onPress={() => setRole(r)} />
          ))}
        </Row>
      ) : null}
      <Row style={{ alignItems: 'flex-start' }}>
        <Field label={t('firstName')} value={form.firstName} onChangeText={set('firstName')} />
        <Field label={t('lastName')} value={form.lastName} onChangeText={set('lastName')} />
        <PhoneField value={form.phone} onChangeText={set('phone')} />
      </Row>
      <WhatsAppFields
        phone={form.phone}
        onWhatsApp={onWhatsApp}
        setOnWhatsApp={setOnWhatsApp}
        whatsapp={form.whatsapp}
        setWhatsapp={set('whatsapp')}
      />
      {role === 'instructor' ? (
        <Row style={{ alignItems: 'flex-start' }}>
          <Field
            label={t('team_payPercent')}
            value={form.payPercent}
            keyboardType="numeric"
            onChangeText={set('payPercent')}
          />
        </Row>
      ) : null}
      <ErrorText text={percent === null ? t('team_percentInvalid') : null} />
      <Txt variant="caption" muted>
        {t('team_emailIsLogin', { email: u.email })}
      </Txt>
      <ErrorText text={error} />
      <Row>
        <Button
          title={t('team_save')}
          onPress={save}
          loading={busy}
          disabled={
            !form.firstName.trim() || phone === null || whatsapp === null || percent === null
          }
        />
        <Button title={t('cancel')} kind="ghost" onPress={onDone} />
      </Row>
      {/* Nobody can disable themselves or the owner (firestore.rules). */}
      {!isMe && !u.owner ? (
        <Button
          title={u.active ? t('team_disable') : t('team_enable')}
          kind={u.active ? 'danger' : 'secondary'}
          onPress={() =>
            updateStaff(u.id, { active: !u.active })
              .then(onDone)
              .catch((e) => onError(String(e)))
          }
        />
      ) : null}
    </View>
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

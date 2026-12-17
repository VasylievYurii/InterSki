import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, View, type ImageSourcePropType } from 'react-native';

import { ContactPhone } from '@/components/contact-phone';
import { DeleteSection } from '@/components/delete-section';
import { LanguagesField } from '@/components/languages-field';
import { PhoneField } from '@/components/phone-field';
import { WhatsAppFields } from '@/components/whatsapp-fields';
import { Button, Card, Chip, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { deleteStaff, sheetNameToSave, updateStaff } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useInstructorLessons, useStaff, useWorkSchedules } from '@/lib/hooks';
import { parsePercent } from '@/lib/percent';
import { optionalPhone, whatsappOf } from '@/lib/phone';
import { describePresence, presenceOf, useNow, type Presence } from '@/lib/presence';
import { addDays, fmtMonth, inSeason, todayISO } from '@/lib/time';
import {
  DEFAULT_TEACH_LANGS,
  fullName,
  roleLabelKey,
  type Role,
  type UserProfile,
} from '@/lib/types';
import { space, useTheme } from '@/theme';

/** "Skier" and "shield-account" of Material Design Icons, as images: the whole font is 1.3 MB. */
const ROLE_ICONS: Record<Role, ImageSourcePropType> = {
  instructor: require('@/assets/images/role-instructor.png'),
  admin: require('@/assets/images/role-admin.png'),
};

/** Instructors first, then admins, each by name. */
const byRoleAndName = (a: UserProfile, b: UserProfile) =>
  Number(a.role === 'admin') - Number(b.role === 'admin') || fullName(a).localeCompare(fullName(b));

export default function Team() {
  const { t } = useI18n();
  const th = useTheme();
  const { profile } = useAuth();
  const staff = useStaff();
  const now = useNow();
  const today = todayISO();
  const schedules = useWorkSchedules(today, today);
  // Instructors who still have to choose this month's work days are greyed out.
  const noSchedule = (u: UserProfile) =>
    u.role === 'instructor' &&
    u.active &&
    inSeason(today) &&
    !schedules.loading &&
    !schedules.error &&
    schedules.workOn(u.id, today) === null;
  const [error, setError] = useState<string | null>(null);
  /** Show only these; null = everyone. */
  const [only, setOnly] = useState<Role | null>(null);
  const shown = useMemo(
    () => staff.data.filter((u) => !only || u.role === only).sort(byRoleAndName),
    [staff.data, only],
  );

  const onlineInstructors = useMemo(
    () => staff.instructors.filter((u) => u.active && presenceOf(u, now).online),
    [staff.instructors, now],
  );

  return (
    <Screen edges={['left', 'right']}>
      <Row>
        <Button
          title=""
          icon={<Ionicons name="add" size={28} color={th.onPrimary} />}
          accessibilityLabel={t('team_newAccount')}
          onPress={() => router.push('/new-account')}
          testID="add-account"
        />
        {(['instructor', 'admin'] as Role[]).map((r) => (
          <RoleFilter
            key={r}
            role={r}
            selected={only === r}
            onPress={() => setOnly(only === r ? null : r)}
          />
        ))}
      </Row>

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

      <ErrorText text={staff.error ?? schedules.error ?? error} />
      {shown.map((u) => (
        <StaffCard
          key={u.id}
          user={u}
          isMe={u.id === profile?.id}
          noSchedule={noSchedule(u)}
          now={now}
          onError={setError}
        />
      ))}
    </Screen>
  );
}

/** Shows only one role in the list; a second tap shows everyone again. */
function RoleFilter({
  role,
  selected,
  onPress,
}: {
  role: Role;
  selected: boolean;
  onPress: () => void;
}) {
  const { t } = useI18n();
  const th = useTheme();
  return (
    <Pressable
      testID={`filter-${role}`}
      accessibilityRole="button"
      accessibilityLabel={t(`team_only_${role}`)}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: th.touch,
        minWidth: 64,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderRadius: th.radius,
        borderColor: selected ? th.accent : th.line,
        backgroundColor: selected ? th.accent : th.surface,
        opacity: pressed ? 0.75 : 1,
      })}>
      <Image
        source={ROLE_ICONS[role]}
        style={{ width: 28, height: 28 }}
        tintColor={selected ? th.onAccent : th.text}
      />
    </Pressable>
  );
}

function StaffCard({
  user: u,
  isMe,
  noSchedule,
  now,
  onError,
}: {
  user: UserProfile;
  isMe: boolean;
  /** Hasn't chosen this month's work days yet. */
  noSchedule: boolean;
  now: number;
  onError: (e: string | null) => void;
}) {
  const { t, locale } = useI18n();
  const th = useTheme();
  const presence = presenceOf(u, now);
  const [editing, setEditing] = useState(false);
  // Other staff can't touch the owner's account (firestore.rules); the owner can edit their own.
  const canEdit = isMe || !u.owner;
  const whatsappNumber = whatsappOf(u);

  // Tap the card's text to edit it. Calendar and the phone are buttons of their own, so
  // they sit between and below the two tap areas (a button inside a button is invalid on
  // the web). The login email shows in the edit form.
  const editable = {
    disabled: !canEdit || editing,
    onPress: () => setEditing(true),
    accessibilityRole: canEdit && !editing ? ('button' as const) : undefined,
    accessibilityHint: canEdit && !editing ? t('team_tapToEdit') : undefined,
  };
  const details =
    !editing &&
    ((whatsappNumber && u.phone && !u.phoneOnWhatsApp) ||
      (u.role === 'instructor' && (u.payPercent || u.teachLangs?.length)) ||
      !u.active);
  // The reminder and the phone number stay readable.
  const faded = noSchedule && !editing ? 0.5 : 1;
  return (
    <Card style={noSchedule ? { backgroundColor: th.surfaceAlt } : undefined}>
      <Pressable
        {...editable}
        style={({ pressed }) => ({ gap: space.sm, opacity: pressed ? 0.7 : faded })}>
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
      </Pressable>

      {noSchedule ? (
        <Txt variant="label" color={th.warning}>
          {t('work_teamNotSet', { month: fmtMonth(todayISO(), locale) })}
        </Txt>
      ) : null}

      {!editing && u.role === 'instructor' ? (
        <View style={{ alignItems: 'flex-start', opacity: faded }}>
          <Button
            title={t('team_calendar')}
            kind="secondary"
            icon={<Ionicons name="calendar-outline" size={20} color={th.text} />}
            onPress={() => router.push({ pathname: '/instructor', params: { id: u.id } })}
          />
        </View>
      ) : null}

      {details ? (
        <Pressable
          {...editable}
          style={({ pressed }) => ({ gap: 2, opacity: pressed ? 0.7 : faded })}>
          {whatsappNumber && u.phone && !u.phoneOnWhatsApp ? (
            <Txt muted>{t('wa_short', { phone: whatsappNumber })}</Txt>
          ) : null}
          {u.role === 'instructor' && u.payPercent ? (
            <Txt muted>{t('team_percent', { n: u.payPercent })}</Txt>
          ) : null}
          {u.role === 'instructor' && u.teachLangs?.length ? (
            <Txt muted>
              {t('team_languagesShort', {
                list: u.teachLangs.map((l) => t(`teach_${l}`)).join(', '),
              })}
            </Txt>
          ) : null}
          {u.active ? null : (
            <Txt variant="caption" color={th.danger}>
              {t('team_disabled')}
            </Txt>
          )}
        </Pressable>
      ) : null}

      {editing ? (
        <EditStaff user={u} isMe={isMe} onDone={() => setEditing(false)} onError={onError} />
      ) : (
        <View style={{ alignItems: 'flex-start' }}>
          <ContactPhone
            phone={u.phone ?? ''}
            whatsapp={whatsappNumber}
            whatsappOnly={!!u.owner}
            kind="link"
          />
        </View>
      )}
    </Card>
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
  /** null = the same as the first name. */
  const [sheetName, setSheetName] = useState<string | null>(u.sheetName || null);
  const [role, setRole] = useState<Role>(u.role);
  const [teachLangs, setTeachLangs] = useState(
    u.teachLangs?.length ? u.teachLangs : DEFAULT_TEACH_LANGS,
  );
  const [onWhatsApp, setOnWhatsApp] = useState(u.phoneOnWhatsApp ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v });

  const phone = optionalPhone(form.phone);
  const whatsapp = onWhatsApp ? '' : optionalPhone(form.whatsapp);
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
        sheetName: sheetNameToSave(sheetName, form.firstName),
        ...(percent !== undefined ? { payPercent: percent } : {}),
        ...(role === 'instructor' ? { teachLangs } : {}),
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
          <Field
            label={t('team_sheetName')}
            value={sheetName ?? form.firstName}
            placeholder={form.firstName.trim()}
            onChangeText={setSheetName}
          />
        </Row>
      ) : null}
      {role === 'instructor' ? (
        <LanguagesField value={teachLangs} onChange={setTeachLangs} />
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
      {/* Nobody can disable or delete themselves or the owner (firestore.rules). */}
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
      {!isMe && !u.owner ? <DeleteStaff user={u} /> : null}
    </View>
  );
}

/** An instructor or another admin; never yourself or the owner. */
function DeleteStaff({ user: u }: { user: UserProfile }) {
  const { t } = useI18n();
  const today = todayISO();
  const admin = u.role === 'admin';
  // An admin can have lessons too, if they were an instructor before.
  const lessons = useInstructorLessons(u.id, today, addDays(today, 365));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Once deleted, the card leaves the list by itself.
  const remove = () => {
    setBusy(true);
    setError(null);
    deleteStaff(u.id).catch((e) => {
      setError(String(e));
      setBusy(false);
    });
  };
  return (
    <DeleteSection
      lessons={lessons}
      title={t(admin ? 'team_deleteAdmin' : 'team_delete')}
      question={t(admin ? 'team_deleteAdminAsk' : 'team_deleteAsk', { name: fullName(u) })}
      yes={t(admin ? 'team_deleteAdminYes' : 'team_deleteYes')}
      blocked={(n, days) => t('team_deleteBlocked', { n, days })}
      onDelete={remove}
      busy={busy}
      error={error}
      testID="delete-staff"
    />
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

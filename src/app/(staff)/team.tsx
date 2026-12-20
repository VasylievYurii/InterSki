import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, View, type ImageSourcePropType } from 'react-native';

import { DeleteSection } from '@/components/delete-section';
import { LanguagesField } from '@/components/languages-field';
import { Avatar, CardGrid, ContactButtons, Tag, useGridCard } from '@/components/person-card';
import { PhoneField } from '@/components/phone-field';
import { WhatsAppFields } from '@/components/whatsapp-fields';
import { Button, Card, Chip, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { useI18n } from '@/i18n';
import { deleteStaff, sheetNameToSave, updateStaff } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useInstructorLessons, useStaff, useWorkSchedules } from '@/lib/hooks';
import { changePercent, parsePercent, percentOn } from '@/lib/percent';
import { optionalPhone, whatsappOf } from '@/lib/phone';
import { describePresence, presenceOf, useNow, type Presence } from '@/lib/presence';
import { addDays, fmtMonth, inSeason, todayISO } from '@/lib/time';
import {
  DEFAULT_TEACH_LANGS,
  fullName,
  langCode,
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
      <CardGrid>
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
      </CardGrid>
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
  const width = useGridCard(editing);

  const canOpen = canEdit && !editing;
  // The reminder and the contact buttons stay readable.
  const faded = noSchedule && !editing ? 0.5 : 1;
  const tags =
    u.role === 'instructor' && (u.teachLangs?.length || u.payPercent) ? (
      <>
        {(u.teachLangs ?? []).map((l) => (
          <Tag key={l} label={langCode(l)} accessibilityLabel={t(`teach_${l}`)} />
        ))}
        {u.payPercent ? (
          <Tag
            label={`${u.payPercent}%`}
            icon="wallet-outline"
            accessibilityLabel={t('team_percent', { n: u.payPercent })}
          />
        ) : null}
      </>
    ) : null;
  return (
    <Card
      style={[
        { gap: space.md },
        noSchedule ? { backgroundColor: th.surfaceAlt } : undefined,
        width,
      ]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {/* Tap the name to edit. The buttons are beside it: a button in a button is invalid on the web. */}
        <Pressable
          disabled={!canOpen}
          onPress={() => setEditing(true)}
          accessibilityRole={canOpen ? 'button' : undefined}
          accessibilityHint={canOpen ? t('team_tapToEdit') : undefined}
          style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.6 : faded })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Avatar person={u} tone={u.role} online={isMe ? undefined : presence.online} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="heading">{fullName(u)}</Txt>
              <Txt variant="caption" muted>
                {t(roleLabelKey(u))}
              </Txt>
              {!isMe ? (
                <Txt variant="caption" color={presence.online ? th.success : th.textMuted}>
                  {describePresence(presence, now, t, locale)}
                </Txt>
              ) : null}
            </View>
          </View>
        </Pressable>
        {editing ? null : (
          <ContactButtons
            name={fullName(u)}
            phone={u.phone ?? ''}
            whatsapp={whatsappNumber}
            whatsappOnly={!!u.owner}
          />
        )}
      </View>

      {noSchedule ? (
        <Row style={{ flexWrap: 'nowrap' }}>
          <Ionicons name="alert-circle" size={20} color={th.warning} />
          <Txt variant="label" color={th.warning} style={{ flexShrink: 1 }}>
            {t('work_teamNotSet', { month: fmtMonth(todayISO(), locale) })}
          </Txt>
        </Row>
      ) : null}

      {editing ? (
        <EditStaff user={u} isMe={isMe} onDone={() => setEditing(false)} onError={onError} />
      ) : (
        <>
          {u.active ? null : (
            <Txt variant="label" color={th.danger}>
              {t('team_disabled')}
            </Txt>
          )}
          {u.phone || whatsappNumber ? (
            <Txt variant="label" muted style={{ opacity: faded }}>
              {u.phone || whatsappNumber}
            </Txt>
          ) : null}
          {whatsappNumber && u.phone && !u.phoneOnWhatsApp ? (
            <Txt variant="caption" muted>
              {t('wa_short', { phone: whatsappNumber })}
            </Txt>
          ) : null}
          {u.role === 'instructor' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Row style={{ flex: 1, gap: 6, opacity: faded }}>{tags}</Row>
              <Button
                title={t('team_calendar')}
                kind="secondary"
                icon={<Ionicons name="calendar-outline" size={18} color={th.text} />}
                onPress={() => router.push({ pathname: '/instructor', params: { id: u.id } })}
                style={{ minHeight: 44, paddingHorizontal: space.lg, borderRadius: 22 }}
              />
            </View>
          ) : null}
        </>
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
  const th = useTheme();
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

  const today = todayISO();
  const pay = percent == null ? null : changePercent(u, percent, today);
  // What lessons before today are paid at, when that differs from what is typed.
  const kept = pay?.payHistory ? percentOn(pay, addDays(today, -1)) : percent;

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
        ...pay,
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
            testID="pay-percent"
          />
          <Field
            label={t('team_sheetName')}
            value={sheetName ?? form.firstName}
            placeholder={form.firstName.trim()}
            onChangeText={setSheetName}
          />
        </Row>
      ) : null}
      <ErrorText text={percent === null ? t('team_percentInvalid') : null} />
      {kept != null && kept !== percent ? (
        <Txt variant="caption" color={th.warning}>
          {t('team_percentFrom', { n: kept })}
        </Txt>
      ) : null}
      {role === 'instructor' ? (
        <LanguagesField value={teachLangs} onChange={setTeachLangs} />
      ) : null}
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

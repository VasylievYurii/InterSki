import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import {
  ClientProfileInfo,
  ClientProfilePicker,
  type ClientProfile,
} from '@/components/client-profile';
import { DayStrip } from '@/components/day-strip';
import { LessonAudit } from '@/components/lesson-audit';
import { PhoneField } from '@/components/phone-field';
import { WhatsAppFields } from '@/components/whatsapp-fields';
import { Button, Card, Chip, Empty, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { suggestedPrice } from '@/constants/pricing';
import { useI18n } from '@/i18n';
import { cancelLesson, createClient, createLesson, updateLesson } from '@/lib/api';
import { freeInstructors, slotStarts } from '@/lib/availability';
import { useClients, useLesson, useLessonsOnDate, useScheduleSettings, useStaff } from '@/lib/hooks';
import { normalizePhone, optionalPhone, phoneMatches } from '@/lib/phone';
import { fmtTime, todayISO } from '@/lib/time';
import {
  clientCopy,
  fullName,
  isValidEmail,
  type Client,
  type Discipline,
  type Lesson,
  type LessonField,
  type LessonInput,
} from '@/lib/types';

const DURATIONS = [60, 120, 180];

/** `/book` books a new lesson; `/book?id=…` edits an existing one. */
export default function BookRoute() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { lesson, error } = useLesson(id);
  if (!id) return <BookForm />;
  if (lesson === undefined) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <ActivityIndicator />
      </Screen>
    );
  }
  if (!lesson) {
    return (
      <Screen edges={['left', 'right', 'bottom']}>
        <ErrorText text={error} />
        <Empty
          icon="trash-outline"
          title={t('edit_notFound')}
          text={t('notFound_hint')}
        />
      </Screen>
    );
  }
  // Keyed so the form starts from the saved values once, then keeps the user's edits.
  return <BookForm key={lesson.id} lesson={lesson} />;
}

/** Reception books or edits a lesson: time → client → instructor. */
function BookForm({ lesson }: { lesson?: Lesson }) {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ date?: string; start?: string }>();
  const settings = useScheduleSettings();
  const { instructors, data: staff } = useStaff();
  const clients = useClients();
  const editing = !!lesson;

  const [date, setDate] = useState(lesson?.date ?? params.date ?? todayISO());
  const [startMin, setStartMin] = useState<number | null>(
    lesson ? lesson.startMin : params.start ? Number(params.start) : null,
  );
  const [durationMin, setDurationMin] = useState(lesson?.durationMin ?? 120);
  const [discipline, setDiscipline] = useState<Discipline>(lesson?.discipline ?? 'ski');
  const [participants, setParticipants] = useState(lesson?.participants ?? 1);
  const [priceText, setPriceText] = useState<string | null>(lesson ? String(lesson.price) : null);

  const [search, setSearch] = useState('');
  // Editing: the lesson's client, from the copy stored on the lesson.
  const [client, setClient] = useState<Client | null>(
    lesson?.clientId
      ? {
          id: lesson.clientId,
          firstName: lesson.clientName,
          lastName: '',
          phone: lesson.clientPhone,
          level: lesson.clientLevel ?? null,
          ageGroup: lesson.clientAge ?? null,
          notes: lesson.clientNotes ?? '',
        }
      : null,
  );
  const [newClient, setNewClient] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    whatsapp: '',
    email: '',
  });
  const [newOnWhatsApp, setNewOnWhatsApp] = useState(true);
  const [newProfile, setNewProfile] = useState<ClientProfile>({ level: null, ageGroup: null });
  const [instructorId, setInstructorId] = useState<string | null>(lesson?.instructorId ?? null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lessons = useLessonsOnDate(date);
  // The lesson being edited must not block its own instructor.
  const others = useMemo(
    () => (lesson ? lessons.data.filter((l) => l.id !== lesson.id) : lessons.data),
    [lessons.data, lesson],
  );
  const free = useMemo(
    () => (startMin === null ? [] : freeInstructors(instructors, others, startMin, durationMin)),
    [instructors, others, startMin, durationMin],
  );
  const price = priceText ?? String(suggestedPrice(participants, durationMin));
  const durations =
    lesson && !DURATIONS.includes(lesson.durationMin)
      ? [...DURATIONS, lesson.durationMin].sort((a, b) => a - b)
      : DURATIONS;
  // Moving a lesson keeps its instructor; saving checks they are still free.
  const resetInstructor = () => {
    if (!editing) setInstructorId(null);
  };

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return clients.data
      .filter(
        (c) =>
          `${c.firstName} ${c.lastName} ${c.phone} ${c.email ?? ''}`.toLowerCase().includes(q) ||
          phoneMatches(c.phone, q),
      )
      .slice(0, 6);
  }, [search, clients.data]);

  const newPhone = normalizePhone(newClient.phone);
  const newWhatsApp = newOnWhatsApp ? '' : optionalPhone(newClient.whatsapp);
  const newClientValid =
    newClient.firstName.trim() && newPhone && newWhatsApp !== null && isValidEmail(newClient.email);
  // An instructor's own reservation may have no client yet: editing can keep it that way.
  const canSave =
    startMin !== null && (client || newClientValid || editing) && Number(price) >= 0;

  const save = async () => {
    if (startMin === null) return;
    if (instructorId && !free.some((i) => i.id === instructorId)) {
      setError(t('book_instructorBusy'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let c = client;
      if (!c && newClientValid && newPhone) {
        const data = {
          firstName: newClient.firstName.trim(),
          lastName: newClient.lastName.trim(),
          phone: newPhone,
          phoneOnWhatsApp: newOnWhatsApp,
          whatsapp: newWhatsApp ?? '',
          email: newClient.email.trim().toLowerCase(),
          ...newProfile,
        };
        c = { id: await createClient(data), ...data };
      }
      // The lesson keeps a copy of the client: take the current one from the clients list.
      if (c) c = clients.data.find((x) => x.id === c?.id) ?? c;
      const instructor = instructors.find((i) => i.id === instructorId);
      if (lesson) {
        const next: Partial<LessonInput> = {
          date,
          startMin,
          durationMin,
          instructorId: instructor?.id ?? null,
          instructorName: instructor ? fullName(instructor) : '',
          discipline,
          participants,
          price: Number(price),
          ...(c ? clientCopy(c) : {}),
        };
        const fields = changedFields(lesson, next);
        if (fields.length) await updateLesson(lesson.id, next, 'edited', fields);
        router.back();
        return;
      }
      if (!c) return;
      await createLesson({
        date,
        startMin,
        durationMin,
        instructorId: instructor?.id ?? null,
        instructorName: instructor ? fullName(instructor) : '',
        ...clientCopy(c),
        discipline,
        participants,
        price: Number(price),
      });
      router.back();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!lesson) return;
    setBusy(true);
    setError(null);
    try {
      await cancelLesson(lesson.id, lesson.status === 'pending' ? 'declined' : 'cancelled');
      router.back();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      {editing ? <Stack.Screen options={{ title: t('edit_title') }} /> : null}
      {lesson?.status === 'cancelled' ? <ErrorText text={t('edit_isCancelled')} /> : null}
      <Txt variant="heading">{t('book_step1')}</Txt>
      <DayStrip value={date} onChange={(d) => { setDate(d); resetInstructor(); }} />
      <Row>
        {slotStarts(settings).map((s) => (
          <Chip key={s} label={fmtTime(s)} selected={s === startMin} onPress={() => { setStartMin(s); resetInstructor(); }} />
        ))}
      </Row>
      <Row>
        {durations.map((d) => (
          <Chip key={d} label={t('hours', { n: d / 60 })} selected={d === durationMin} onPress={() => setDurationMin(d)} />
        ))}
      </Row>

      <Txt variant="heading">{t('book_step2')}</Txt>
      {client ? (
        <Card>
          <Txt variant="label">{fullName(client)}</Txt>
          <Txt muted>{[client.phone, client.email].filter(Boolean).join(' · ')}</Txt>
          <ClientProfileInfo level={client.level} ageGroup={client.ageGroup} notes={client.notes} />
          <Button title={t('change')} kind="ghost" onPress={() => setClient(null)} />
        </Card>
      ) : (
        <>
          {lesson?.clientName ? (
            <Txt variant="caption" muted>
              {t('edit_keepClient', { name: lesson.clientName })}
            </Txt>
          ) : null}
          <Field label={t('book_searchClient')} value={search} onChangeText={setSearch} />
          {matches.map((c) => (
            <Chip key={c.id} label={`${fullName(c)} · ${c.phone}`} onPress={() => setClient(c)} />
          ))}
          <Txt variant="caption" muted>
            {t('book_orNewClient')}
          </Txt>
          <Row style={{ alignItems: 'flex-start' }}>
            <Field label={t('firstName')} value={newClient.firstName} onChangeText={(v) => setNewClient({ ...newClient, firstName: v })} />
            <Field label={t('lastName')} value={newClient.lastName} onChangeText={(v) => setNewClient({ ...newClient, lastName: v })} />
            <PhoneField value={newClient.phone} onChangeText={(v) => setNewClient({ ...newClient, phone: v })} />
            <Field
              label={t('clients_emailOptional')}
              value={newClient.email}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onChangeText={(v) => setNewClient({ ...newClient, email: v })}
            />
          </Row>
          <WhatsAppFields
            phone={newClient.phone}
            onWhatsApp={newOnWhatsApp}
            setOnWhatsApp={setNewOnWhatsApp}
            whatsapp={newClient.whatsapp}
            setWhatsapp={(v) => setNewClient({ ...newClient, whatsapp: v })}
          />
          {newWhatsApp === null ? <ErrorText text={t('phone_invalid')} /> : null}
          {isValidEmail(newClient.email) ? null : <ErrorText text={t('clients_invalidEmail')} />}
          <ClientProfilePicker value={newProfile} onChange={setNewProfile} />
        </>
      )}

      <Txt variant="heading">{t('book_step3')}</Txt>
      <Row>
        <Chip label={t('ski')} selected={discipline === 'ski'} onPress={() => setDiscipline('ski')} />
        <Chip label={t('snowboard')} selected={discipline === 'snowboard'} onPress={() => setDiscipline('snowboard')} />
      </Row>
      <Row>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <Chip
            key={n}
            label={n === 1 ? t('book_private') : t('people', { n })}
            selected={n === participants}
            onPress={() => { setParticipants(n); setPriceText(null); }}
          />
        ))}
      </Row>
      <Field label={t('book_price')} value={price} keyboardType="numeric" onChangeText={setPriceText} />

      <Txt variant="heading">{t('book_step4')}</Txt>
      {startMin === null ? (
        <Txt muted>{t('book_pickTimeFirst')}</Txt>
      ) : free.length === 0 ? (
        <Txt muted>{t('book_noFreeInstructors')}</Txt>
      ) : (
        <Row>
          {free.map((i) => (
            <Chip
              key={i.id}
              label={fullName(i)}
              selected={i.id === instructorId}
              onPress={() => setInstructorId(i.id === instructorId ? null : i.id)}
            />
          ))}
        </Row>
      )}

      <ErrorText text={error} />
      <Button
        title={editing ? t('edit_save') : t('book_save')}
        onPress={save}
        loading={busy}
        disabled={!canSave}
      />
      {lesson && lesson.status !== 'cancelled' ? (
        <Button title={t('edit_cancelLesson')} kind="danger" onPress={cancel} disabled={busy} />
      ) : null}

      {lesson ? (
        <>
          <Txt variant="heading">{t('audit_title')}</Txt>
          <LessonAudit lesson={lesson} staff={staff} full />
        </>
      ) : null}
    </Screen>
  );
}

/** Which parts of a lesson an edit changes, for its history entry. */
function changedFields(before: Lesson, next: Partial<LessonInput>): LessonField[] {
  const out: LessonField[] = [];
  if (next.date !== before.date) out.push('date');
  if (next.startMin !== before.startMin) out.push('time');
  if (next.durationMin !== before.durationMin) out.push('duration');
  if ((next.instructorId ?? null) !== (before.instructorId ?? null)) out.push('instructor');
  if (next.clientId !== undefined && next.clientId !== before.clientId) out.push('client');
  if (next.discipline !== before.discipline) out.push('discipline');
  if (next.participants !== before.participants) out.push('participants');
  if (next.price !== before.price) out.push('price');
  return out;
}

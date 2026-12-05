import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { DayStrip } from '@/components/day-strip';
import { Button, Card, Chip, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { suggestedPrice } from '@/constants/pricing';
import { useI18n } from '@/i18n';
import { createClient, createLesson } from '@/lib/api';
import { freeInstructors, slotStarts } from '@/lib/availability';
import { useClients, useLessonsOnDate, useScheduleSettings, useStaff } from '@/lib/hooks';
import { fmtTime, todayISO } from '@/lib/time';
import { fullName, isValidEmail, type Client, type Discipline } from '@/lib/types';

const DURATIONS = [60, 120, 180];

/** Reception books a lesson: time → client → instructor. */
export default function Book() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ date?: string; start?: string }>();
  const settings = useScheduleSettings();
  const { instructors } = useStaff();
  const clients = useClients();

  const [date, setDate] = useState(params.date ?? todayISO());
  const [startMin, setStartMin] = useState<number | null>(params.start ? Number(params.start) : null);
  const [durationMin, setDurationMin] = useState(120);
  const [discipline, setDiscipline] = useState<Discipline>('ski');
  const [participants, setParticipants] = useState(1);
  const [priceText, setPriceText] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [client, setClient] = useState<Client | null>(null);
  const [newClient, setNewClient] = useState({ firstName: '', lastName: '', phone: '', email: '' });
  const [instructorId, setInstructorId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lessons = useLessonsOnDate(date);
  const free = useMemo(
    () => (startMin === null ? [] : freeInstructors(instructors, lessons.data, startMin, durationMin)),
    [instructors, lessons.data, startMin, durationMin],
  );
  const price = priceText ?? String(suggestedPrice(participants, durationMin));

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return clients.data
      .filter((c) => `${c.firstName} ${c.lastName} ${c.phone} ${c.email ?? ''}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [search, clients.data]);

  const newClientValid = newClient.firstName.trim() && newClient.phone.trim() && isValidEmail(newClient.email);
  const canSave = startMin !== null && (client || newClientValid) && Number(price) >= 0;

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
      if (!c) {
        const data = {
          firstName: newClient.firstName.trim(),
          lastName: newClient.lastName.trim(),
          phone: newClient.phone.trim(),
          email: newClient.email.trim().toLowerCase(),
        };
        c = { id: await createClient(data), ...data };
      }
      const instructor = instructors.find((i) => i.id === instructorId);
      await createLesson({
        date,
        startMin,
        durationMin,
        instructorId: instructor?.id ?? null,
        instructorName: instructor ? fullName(instructor) : '',
        clientId: c.id,
        clientName: fullName(c),
        clientPhone: c.phone,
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

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <Txt variant="heading">{t('book_step1')}</Txt>
      <DayStrip value={date} onChange={(d) => { setDate(d); setInstructorId(null); }} />
      <Row>
        {slotStarts(settings).map((s) => (
          <Chip key={s} label={fmtTime(s)} selected={s === startMin} onPress={() => { setStartMin(s); setInstructorId(null); }} />
        ))}
      </Row>
      <Row>
        {DURATIONS.map((d) => (
          <Chip key={d} label={t('hours', { n: d / 60 })} selected={d === durationMin} onPress={() => setDurationMin(d)} />
        ))}
      </Row>

      <Txt variant="heading">{t('book_step2')}</Txt>
      {client ? (
        <Card>
          <Txt variant="label">{fullName(client)}</Txt>
          <Txt muted>{[client.phone, client.email].filter(Boolean).join(' · ')}</Txt>
          <Button title={t('change')} kind="ghost" onPress={() => setClient(null)} />
        </Card>
      ) : (
        <>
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
            <Field
              label={t('phone')}
              value={newClient.phone}
              keyboardType="phone-pad"
              onChangeText={(v) => setNewClient({ ...newClient, phone: v })}
            />
            <Field
              label={t('clients_emailOptional')}
              value={newClient.email}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onChangeText={(v) => setNewClient({ ...newClient, email: v })}
            />
          </Row>
          {isValidEmail(newClient.email) ? null : <ErrorText text={t('clients_invalidEmail')} />}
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
      <Button title={t('book_save')} onPress={save} loading={busy} disabled={!canSave} />
    </Screen>
  );
}

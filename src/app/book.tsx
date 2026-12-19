import { Stack, useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import {
  ClientLanguagePicker,
  ClientProfileInfo,
  ClientProfilePicker,
  type ClientProfile,
} from '@/components/client-profile';
import { ConfirmButton } from '@/components/confirm-button';
import { goBack } from '@/components/header-back';
import { ContactPhone } from '@/components/contact-phone';
import { LessonAudit } from '@/components/lesson-audit';
import { loadByDay, MonthCalendar } from '@/components/month-calendar';
import { DuplicateClient, useDuplicates } from '@/components/duplicate-client';
import { PhoneField } from '@/components/phone-field';
import { WhatsAppFields } from '@/components/whatsapp-fields';
import { Button, Card, Chip, Empty, ErrorText, Field, Row, Screen, Txt } from '@/components/ui';
import { suggestedPrice } from '@/constants/pricing';
import { useI18n } from '@/i18n';
import {
  cancelLesson,
  createClient,
  createLesson,
  createLessonSeries,
  updateClient,
  updateLesson,
} from '@/lib/api';
import {
  freeOnDates,
  lessonsByDate,
  seriesSuggestions,
  slotStarts,
  type AlmostOption,
  type DatesOption,
  type DayData,
  type DayTimes as DayTimesMap,
} from '@/lib/availability';
import {
  useClients,
  useLesson,
  useLessonsBetween,
  useScheduleSettings,
  useSeriesLessons,
  useStaff,
  useWorkSchedules,
} from '@/lib/hooks';
import { normalizePhone, optionalPhone, phoneCountry, phoneMatches, whatsappOf } from '@/lib/phone';
import {
  addDays,
  fmtDayLong,
  fmtDayShort,
  fmtRange,
  fmtTime,
  monthRange,
  nowMin,
  todayISO,
} from '@/lib/time';
import {
  clientCopy,
  DEFAULT_TEACH_LANGS,
  fullName,
  instructorsCopy,
  lessonInstructorIds,
  lessonName,
  isValidEmail,
  langCode,
  type Client,
  type Discipline,
  type Lesson,
  type LessonField,
  type LessonGuest,
  type LessonInput,
  type TeachLang,
  type UserProfile,
} from '@/lib/types';
import { space, useTheme } from '@/theme';

const DURATIONS = [60, 120, 180];
/** A series is booked within two weeks of its first day. */
const SERIES_WINDOW = 14;
const MAX_SERIES = 7;

const consecutive = (from: string, n: number) =>
  Array.from({ length: n }, (_, i) => addDays(from, i));

/** "Thu 12" */
function useDayLabel() {
  const { locale } = useI18n();
  return (d: string) => {
    const { weekday, day } = fmtDayShort(d, locale);
    return `${weekday} ${day}`;
  };
}

/** "Ion, Maria, Andrei +2" */
const names = (list: UserProfile[]) =>
  list
    .slice(0, 3)
    .map((i) => i.firstName)
    .join(', ') + (list.length > 3 ? ` +${list.length - 3}` : '');

/** Place of the language among those the instructor teaches in; Infinity = doesn't. */
const langRank = (p: UserProfile, lang: TeachLang) => {
  const i = p.teachLangs?.indexOf(lang) ?? -1;
  return i < 0 ? Infinity : i;
};
/** Who teaches in the language first, and of those, who prefers it most. */
const byLanguage = (list: UserProfile[], lang: TeachLang | null) =>
  lang
    ? [...list].sort((a, b) => {
        const x = langRank(a, lang);
        const y = langRank(b, lang);
        return x === y ? 0 : x - y;
      })
    : list;

const isActive = (p: UserProfile) => p.active && p.role === 'instructor';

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

/**
 * Reception books or edits a lesson: time → client → instructor. A new booking can
 * cover several days with the same instructor and time (a series).
 * `instructor` param: booking from that instructor's calendar.
 */
function BookForm({ lesson }: { lesson?: Lesson }) {
  const { t, locale, lang: appLang } = useI18n();
  const dayLabel = useDayLabel();
  const params = useLocalSearchParams<{ date?: string; start?: string; instructor?: string }>();
  const settings = useScheduleSettings();
  const { instructors, everyone: staff } = useStaff();
  const clients = useClients();
  const editing = !!lesson;

  const [date, setDate] = useState(lesson?.date ?? params.date ?? todayISO());
  // Leafing through the calendar keeps the chosen day until another one is tapped.
  const [shownMonth, setShownMonth] = useState(date);
  const month = monthRange(shownMonth);
  const monthLessons = useLessonsBetween(month.from, month.to);
  const monthLoad = useMemo(() => loadByDay(monthLessons.data), [monthLessons.data]);
  // The series' days, always starting with `date`. Editing keeps one lesson.
  const [dates, setDates] = useState<string[]>(() => [date]);
  // Series days the client takes at another hour than the rest.
  const [dayTimesAll, setDayTimes] = useState<DayTimesMap>({});
  const dayTimes = useMemo(
    () => Object.fromEntries(Object.entries(dayTimesAll).filter(([d]) => dates.includes(d))),
    [dayTimesAll, dates],
  );
  // "+ Different time for a day": the day being given its own hour.
  const [dayTimeFor, setDayTimeFor] = useState<string | null | undefined>(undefined);
  const [startMin, setStartMin] = useState<number | null>(
    lesson ? lesson.startMin : params.start ? Number(params.start) : null,
  );
  const [durationMin, setDurationMin] = useState(lesson?.durationMin ?? 120);
  const [discipline, setDiscipline] = useState<Discipline>(lesson?.discipline ?? 'ski');
  const [participants, setParticipants] = useState(lesson?.participants ?? 1);
  // An unanswered reservation has no price yet (0): offer the list price, as Requests does.
  const [priceText, setPriceText] = useState<string | null>(
    lesson && (lesson.price || lesson.status !== 'pending') ? String(lesson.price) : null,
  );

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
          lang: lesson.clientLang ?? null,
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
  const [newOnWhatsApp, setNewOnWhatsApp] = useState(false);
  const [newProfile, setNewProfile] = useState<ClientProfile>({ level: null, ageGroup: null });
  // Picked here, or as saved on the client (undefined = not touched).
  const [pickedLang, setPickedLang] = useState<TeachLang | null | undefined>(undefined);
  const savedLang = (clients.data.find((c) => c.id === client?.id) ?? client)?.lang ?? null;
  const clientLang = pickedLang === undefined ? savedLang : pickedLang;
  // Booked for a friend of the client: their own name, level and language, on this lesson only.
  const [guestName, setGuestName] = useState(lesson?.guest?.name ?? '');
  const [guestProfile, setGuestProfile] = useState<ClientProfile>({
    level: lesson?.guest?.level ?? null,
    ageGroup: lesson?.guest?.ageGroup ?? null,
  });
  // undefined = not touched: the client's language.
  const [guestLang, setGuestLang] = useState<TeachLang | null | undefined>(lesson?.guest?.lang);
  const hasGuest = !!guestName.trim();
  const lang = hasGuest && guestLang !== undefined ? guestLang : clientLang;
  const chooseClient = (c: Client | null) => {
    setClient(c);
    setPickedLang(undefined);
  };
  // Everyone teaching the lesson, lead first. A big group can have several instructors.
  const [instructorIds, setInstructorIds] = useState<string[]>(() =>
    lesson ? lessonInstructorIds(lesson) : params.instructor ? [params.instructor] : [],
  );
  const setInstructor = (id: string) => setInstructorIds([id]);
  const toggleInstructor = (id: string) =>
    setInstructorIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  // Opened from an instructor's calendar: offer only them, until reception asks for everyone.
  const [onlyId, setOnlyId] = useState(editing ? undefined : params.instructor);

  // A greyed-out instructor who was tapped: remind them, or choose them anyway.
  const [remindId, setRemindId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Every day a series (or a suggestion for one) can reach.
  const lastDate = addDays(date, SERIES_WINDOW - 1);
  const lessons = useLessonsBetween(date, lastDate);
  // The lesson being edited must not block its own instructor.
  // Nor may a day off approved after booking block other edits: at its own time the lesson
  // keeps its instructors (a warning shows instead).
  const schedules = useWorkSchedules(date, lastDate);
  const { workOn, works } = schedules;
  const dayData = useMemo(
    (): DayData => ({
      lessons: lessonsByDate(lesson ? lessons.data.filter((l) => l.id !== lesson.id) : lessons.data),
      works: (id, d, s, dur) =>
        works(id, d, s, dur) ||
        (!!lesson &&
          d === lesson.date &&
          s >= lesson.startMin &&
          s + dur <= lesson.startMin + lesson.durationMin &&
          lessonInstructorIds(lesson).includes(id)),
    }),
    [lessons.data, lesson, works],
  );
  const pool = useMemo(
    () => byLanguage(onlyId ? instructors.filter((i) => i.id === onlyId) : instructors, lang),
    [instructors, onlyId, lang],
  );
  const free = useMemo(
    () =>
      startMin === null ? [] : freeOnDates(pool, dayData, dates, startMin, durationMin, dayTimes),
    [pool, dayData, dates, startMin, durationMin, dayTimes],
  );
  // From the whole team: someone on the lesson may be disabled or no longer an instructor.
  const pickedList = instructorIds.flatMap((id) => staff.filter((i) => i.id === id));
  const picked = pickedList[0];
  const offNow =
    startMin === null
      ? []
      : pickedList.filter((i) =>
          dates.some((d) => !works(i.id, d, dayTimes[d] ?? startMin, durationMin)),
        );
  // Free as far as we know, but they haven't said which days they work.
  const notSet = schedules.loading
    ? []
    : free.filter((i) => dates.some((d) => workOn(i.id, d) === null));
  const isNotSet = (i: UserProfile) => notSet.includes(i);
  const remind = notSet.find((i) => i.id === remindId && !instructorIds.includes(i.id));
  // Chosen instructors who are busy on some of the days, and on which.
  const pickedBusy =
    startMin === null
      ? []
      : pickedList
          .filter((p) => !free.some((i) => i.id === p.id))
          .map((p) => ({
            instructor: p,
            days: dates.filter(
              (d) => !freeOnDates([p], dayData, [d], startMin, durationMin, dayTimes).length,
            ),
          }));
  // Nobody fits, or a chosen instructor doesn't: offer alternatives.
  const stuck =
    free.length === 0 || pickedBusy.filter((b) => isActive(b.instructor)).length > 0;
  // Edited without leaving its own time, a lesson may keep whoever is on it already, so a
  // disabled instructor doesn't block other changes.
  const mayKeep = (id: string) =>
    !!lesson &&
    startMin !== null &&
    date === lesson.date &&
    startMin >= lesson.startMin &&
    startMin + durationMin <= lesson.startMin + lesson.durationMin &&
    lessonInstructorIds(lesson).includes(id);
  const suggestions = useMemo(
    () =>
      startMin === null || lessons.loading || schedules.loading || !stuck
        ? null
        : seriesSuggestions({
            settings,
            instructors: pool,
            data: dayData,
            dates,
            startMin,
            durationMin,
            lastDate,
            dayTimes,
          }),
    [settings, pool, dayData, dates, startMin, durationMin, lastDate, dayTimes, lessons.loading, schedules.loading, stuck],
  );
  // Languages somebody at the school teaches in come first in the picker.
  const taughtLangs = instructors.flatMap((i) => (i.active ? (i.teachLangs ?? []) : []));
  if (!taughtLangs.length) taughtLangs.push(...DEFAULT_TEACH_LANGS);
  // Free instructors in the order to offer them: who hasn't chosen work days goes last.
  const offered = [...free.filter((i) => !isNotSet(i)), ...notSet];
  const speaking = lang ? offered.filter((i) => i.teachLangs?.includes(lang)) : [];
  const others = offered.filter((i) => !speaking.includes(i));
  const series = dates.length > 1;
  const price = priceText ?? String(suggestedPrice(participants, durationMin));
  const durations =
    lesson && !DURATIONS.includes(lesson.durationMin)
      ? [...DURATIONS, lesson.durationMin].sort((a, b) => a - b)
      : DURATIONS;
  // A lesson at list price follows its new length; an agreed price stays, with the list price
  // shown next to it (same rule as priceAfterChange in api.ts).
  const pickDuration = (d: number) => {
    if (lesson && Number(price) === suggestedPrice(participants, durationMin)) setPriceText(null);
    setDurationMin(d);
  };
  // Moving a lesson keeps its instructor; saving checks they are still free.
  const resetInstructor = () => {
    if (!editing && !onlyId) setInstructorIds([]);
  };
  const pickDay = (d: string) => {
    setDate(d);
    setShownMonth(d);
    setDates(consecutive(d, dates.length));
    setDayTimes({});
    resetInstructor();
  };
  // The first day stays: it is the day picked above.
  const toggleDay = (d: string) => {
    if (d === date) return;
    setDates(dates.includes(d) ? dates.filter((x) => x !== d) : [...dates, d].sort());
    resetInstructor();
  };
  // Other days at the same time start over; swapping one busy day keeps the days' own hours.
  const applyDates = (next: string[], instructor?: UserProfile) => {
    setDate(next[0]);
    setShownMonth(next[0]);
    setDates(next);
    if (instructor) setInstructor(instructor.id);
    else {
      setDayTimes({});
      resetInstructor();
    }
  };
  const setDayTime = (d: string, s: number | null, instructor?: UserProfile) => {
    const next = { ...dayTimesAll };
    if (s === null || s === startMin) delete next[d];
    else next[d] = s;
    setDayTimes(next);
    if (instructor) setInstructor(instructor.id);
    else resetInstructor();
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
  const duplicates = useDuplicates(
    clients.data,
    client ? null : newPhone,
    client ? '' : newClient.email,
  );
  // An instructor's own reservation may have no client yet: editing can keep it that way.
  const canSave =
    startMin !== null &&
    !schedules.loading &&
    (client || (newClientValid && !clients.loading) || editing) &&
    !duplicates.undecided &&
    Number(price) >= 0;

  const save = async () => {
    if (startMin === null) return;
    const blocked = instructorIds.find((id) => !free.some((i) => i.id === id) && !mayKeep(id));
    if (blocked) {
      const gone = pickedList.find((i) => i.id === blocked && !isActive(i));
      setError(
        gone ? t('book_pickedInactive', { name: fullName(gone) }) : t('book_instructorBusy'),
      );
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
          lang: clientLang,
        };
        c = { id: await createClient(data, duplicates.matches, clients.data), ...data };
      }
      // The lesson keeps a copy of the client: take the current one from the clients list.
      if (c) c = clients.data.find((x) => x.id === c?.id) ?? c;
      // Remembered on the client, so the next booking starts with it.
      if (c && (c.lang ?? null) !== clientLang) {
        await updateClient(c.id, { lang: clientLang });
        c = { ...c, lang: clientLang };
      }
      const guest = hasGuest ? { name: guestName.trim(), ...guestProfile, lang } : null;
      const who = instructorsCopy(pickedList);
      if (lesson) {
        // The team list isn't complete (still loading): leave the same instructors as they are.
        const unknown = pickedList.length < instructorIds.length;
        const next: Partial<LessonInput> = {
          date,
          startMin,
          durationMin,
          ...(unknown ? {} : who),
          discipline,
          participants,
          price: Number(price),
          ...(c ? clientCopy(c) : {}),
          guest,
        };
        const fields = changedFields(lesson, next);
        if (fields.length) await updateLesson(lesson.id, next, 'edited', fields);
        goBack();
        return;
      }
      if (!c) return;
      if (series) {
        await createLessonSeries(
          {
            durationMin,
            ...who,
            ...clientCopy(c),
            guest,
            discipline,
            participants,
            price: Number(price),
          },
          dates.map((d) => ({ date: d, startMin: dayTimes[d] ?? startMin })),
        );
        goBack();
        return;
      }
      await createLesson({
        date,
        startMin,
        durationMin,
        ...who,
        ...clientCopy(c),
        guest,
        discipline,
        participants,
        price: Number(price),
      });
      goBack();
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
      goBack();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  const instructorChip = (i: UserProfile) => {
    const langs = i.teachLangs?.length ? ` · ${i.teachLangs.map(langCode).join(', ')}` : '';
    const lead =
      instructorIds.length > 1 && i.id === instructorIds[0] ? ` · ${t('book_lead')}` : '';
    return (
      <Chip
        key={i.id}
        dim={isNotSet(i)}
        label={`${fullName(i)}${langs}${lead}`}
        selected={instructorIds.includes(i.id)}
        onPress={() => {
          if (isNotSet(i) && !instructorIds.includes(i.id)) {
            setRemindId(i.id === remindId ? null : i.id);
            return;
          }
          setRemindId(null);
          toggleInstructor(i.id);
        }}
        testID={`instructor-${i.id}`}
      />
    );
  };

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      {editing ? <Stack.Screen options={{ title: t('edit_title') }} /> : null}
      {lesson?.status === 'cancelled' ? <ErrorText text={t('edit_isCancelled')} /> : null}
      <Txt variant="heading">{t('book_step1')}</Txt>
      <View style={{ width: '100%', maxWidth: 640 }}>
        <MonthCalendar
          value={date}
          onChange={pickDay}
          month={shownMonth}
          onMonth={setShownMonth}
          minDate={lesson && lesson.date < todayISO() ? lesson.date : todayISO()}
          load={monthLoad}
          capacityMin={
            instructors.filter((i) => i.active).length * (settings.dayEndMin - settings.dayStartMin)
          }
        />
      </View>
      <Txt variant="label" style={{ textTransform: 'capitalize' }}>
        {fmtDayLong(date, locale)}
      </Txt>
      <Row>
        {slotStarts(settings).map((s) => (
          <Chip key={s} label={fmtTime(s)} selected={s === startMin} onPress={() => { setStartMin(s); resetInstructor(); }} />
        ))}
      </Row>
      <Row>
        {durations.map((d) => (
          <Chip key={d} label={t('hours', { n: d / 60 })} selected={d === durationMin} onPress={() => pickDuration(d)} />
        ))}
      </Row>
      {editing ? null : (
        <>
          <Txt variant="label">{t('book_days')}</Txt>
          <Row>
            {Array.from({ length: MAX_SERIES }, (_, i) => i + 1).map((n) => (
              <Chip
                key={n}
                label={String(n)}
                selected={n === dates.length}
                onPress={() => { setDates(consecutive(date, n)); setDayTimes({}); resetInstructor(); }}
                testID={`series-days-${n}`}
              />
            ))}
          </Row>
          {series ? (
            <>
              <Txt variant="caption" muted>
                {t('book_daysHint')}
              </Txt>
              <Row>
                {consecutive(date, SERIES_WINDOW).map((d) => (
                  <Chip
                    key={d}
                    label={dayTimes[d] !== undefined ? `${dayLabel(d)} · ${fmtTime(dayTimes[d])}` : dayLabel(d)}
                    selected={dates.includes(d)}
                    onPress={() => toggleDay(d)}
                  />
                ))}
              </Row>
              <DayTimes
                dates={dates}
                dayTimes={dayTimes}
                slots={slotStarts(settings).filter((s) => s + durationMin <= settings.dayEndMin)}
                baseStart={startMin}
                editing={dayTimeFor}
                setEditing={setDayTimeFor}
                onSet={(d, s) => setDayTime(d, s)}
              />
            </>
          ) : null}
        </>
      )}

      <Txt variant="heading">{t('book_step2')}</Txt>
      {client ? (
        <Card>
          <Txt variant="label">{fullName(client)}</Txt>
          <Txt muted>{[client.phone, phoneCountry(client.phone, appLang), client.email].filter(Boolean).join(' · ')}</Txt>
          <ClientProfileInfo level={client.level} ageGroup={client.ageGroup} notes={client.notes} />
          <Button title={t('change')} kind="ghost" onPress={() => chooseClient(null)} />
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
            <Chip key={c.id} label={`${fullName(c)} · ${c.phone}`} onPress={() => chooseClient(c)} />
          ))}
          <Txt variant="caption" muted>
            {t('book_orNewClient')}
          </Txt>
          <Row style={{ alignItems: 'flex-start' }}>
            <Field label={t('firstName')} value={newClient.firstName} onChangeText={(v) => setNewClient({ ...newClient, firstName: v })} />
            <Field label={t('lastName')} value={newClient.lastName} onChangeText={(v) => setNewClient({ ...newClient, lastName: v })} />
            <PhoneField value={newClient.phone} onChangeText={(v) => setNewClient({ ...newClient, phone: v })} showCountry />
            <Field
              label={t('clients_emailOptional')}
              value={newClient.email}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onChangeText={(v) => setNewClient({ ...newClient, email: v })}
            />
          </Row>
          {/* While saving, the new card itself already shows up in the list. */}
          {busy ? null : <DuplicateClient {...duplicates} onSame={chooseClient} />}
          <WhatsAppFields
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

      <Field
        label={t('book_guest')}
        value={guestName}
        onChangeText={setGuestName}
        testID="guest-name"
      />
      <Txt variant="caption" muted>
        {t('book_guestHint')}
      </Txt>
      {hasGuest ? (
        <ClientProfilePicker
          value={guestProfile}
          onChange={setGuestProfile}
          name={guestName.trim()}
        />
      ) : null}

      <ClientLanguagePicker
        value={lang}
        onChange={hasGuest ? setGuestLang : setPickedLang}
        common={taughtLangs}
        name={hasGuest ? guestName.trim() : undefined}
      />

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
      <Field
        label={series ? t('book_pricePerLesson') : t('book_price')}
        value={price}
        keyboardType="numeric"
        onChangeText={setPriceText}
      />
      {lesson &&
      durationMin !== lesson.durationMin &&
      Number(price) !== suggestedPrice(participants, durationMin) ? (
        <Txt variant="caption" muted>
          {t('book_listPrice', { sum: suggestedPrice(participants, durationMin) })}
        </Txt>
      ) : null}
      {series && Number(price) > 0 ? (
        <Txt variant="caption" muted>
          {t('book_total', { n: dates.length, sum: Number(price) * dates.length })}
        </Txt>
      ) : null}

      <Txt variant="heading">{t('book_step4')}</Txt>
      {startMin === null ? (
        <Txt muted>{t('book_pickTimeFirst')}</Txt>
      ) : free.length === 0 ? (
        <Txt muted>
          {onlyId && picked
            ? t('book_instructorNotFree', { name: fullName(picked) })
            : series
              ? t('book_noFreeSeries')
              : t('book_noFreeInstructors')}
        </Txt>
      ) : (
        <>
          {lang ? (
            <Txt variant="label">
              {t(speaking.length ? 'book_langMatch' : 'book_langNone', {
                name: t(`teach_${lang}`),
              })}
            </Txt>
          ) : null}
          {speaking.length ? <Row>{speaking.map(instructorChip)}</Row> : null}
          {speaking.length && others.length ? (
            <Txt variant="label">{t('book_langOther')}</Txt>
          ) : null}
          {others.length ? <Row>{others.map(instructorChip)}</Row> : null}
          {free.length > 1 ? (
            <Txt variant="caption" muted>
              {instructorIds.length > 1
                ? t('book_instructorsPicked', { n: instructorIds.length })
                : t('book_severalHint')}
            </Txt>
          ) : null}
        </>
      )}
      {notSet.length ? (
        <Txt variant="caption" muted>
          {t('work_bookNotSet')}
        </Txt>
      ) : null}
      {remind ? (
        <Card>
          <Txt variant="label">{t('work_bookRemind', { name: fullName(remind) })}</Txt>
          <View style={{ alignItems: 'flex-start' }}>
            <ContactPhone phone={remind.phone ?? ''} whatsapp={whatsappOf(remind)} kind="link" />
          </View>
          <Button
            title={t('work_bookAnyway')}
            kind="secondary"
            onPress={() => {
              setRemindId(null);
              toggleInstructor(remind.id);
            }}
          />
        </Card>
      ) : null}
      <ErrorText text={schedules.error} />
      {offNow.map((i) => (
        <ErrorText key={i.id} text={t('work_bookOff', { name: fullName(i) })} />
      ))}
      {!onlyId
        ? pickedBusy.map((b) => (
            <ErrorText
              key={b.instructor.id}
              text={
                isActive(b.instructor)
                  ? t('book_pickedBusy', {
                      name: fullName(b.instructor),
                      days: b.days.map(dayLabel).join(', '),
                    })
                  : t('book_pickedInactive', { name: fullName(b.instructor) })
              }
            />
          ))
        : null}
      {/* They aren't among the free ones above, so this is where they are taken off. */}
      {!onlyId && pickedBusy.length ? (
        <Row>
          {pickedBusy.map(({ instructor: i }) => (
            <Chip
              key={i.id}
              label={`${fullName(i)}  ✕`}
              selected
              onPress={() => toggleInstructor(i.id)}
              testID={`remove-instructor-${i.id}`}
            />
          ))}
        </Row>
      ) : null}
      {onlyId ? (
        <Button
          title={t('book_allInstructors')}
          kind="ghost"
          onPress={() => setOnlyId(undefined)}
        />
      ) : null}
      {suggestions && startMin !== null ? (
        <Suggestions
          s={suggestions}
          startMin={startMin}
          durationMin={durationMin}
          onTime={(s) => { setStartMin(s); setDayTimes({}); resetInstructor(); }}
          onDates={applyDates}
          onShift={(d, s, i) => setDayTime(d, s, i)}
        />
      ) : null}

      <ErrorText text={error} />
      {duplicates.undecided && !busy ? <ErrorText text={t('dup_choose')} /> : null}
      <Button
        title={editing ? t('edit_save') : series ? t('book_saveSeries', { n: dates.length }) : t('book_save')}
        onPress={save}
        loading={busy}
        disabled={!canSave}
      />
      {lesson && lesson.status !== 'cancelled' ? (
        <ConfirmButton
          title={t('edit_cancelLesson')}
          question={t('edit_cancelAsk', {
            lesson: [
              lessonName(lesson),
              `${dayLabel(lesson.date)}, ${fmtRange(lesson.startMin, lesson.durationMin)}`,
            ]
              .filter(Boolean)
              .join(' · '),
          })}
          yes={t('edit_cancelYes')}
          onConfirm={cancel}
          disabled={busy}
          testID="cancel-lesson"
        />
      ) : null}

      {lesson?.seriesId ? <SeriesInfo lesson={lesson} /> : null}

      {lesson ? (
        <>
          <Txt variant="heading">{t('audit_title')}</Txt>
          <LessonAudit lesson={lesson} staff={staff} full />
        </>
      ) : null}
    </Screen>
  );
}

/**
 * Nobody is free at the chosen time on all chosen days: what else reception can
 * offer the client. Tapping an option applies it to the form.
 */
function Suggestions({
  s,
  startMin,
  durationMin,
  onTime,
  onDates,
  onShift,
}: {
  s: NonNullable<ReturnType<typeof seriesSuggestions>>;
  startMin: number;
  durationMin: number;
  onTime: (startMin: number) => void;
  onDates: (dates: string[], instructor?: UserProfile) => void;
  onShift: (date: string, startMin: number, instructor: UserProfile) => void;
}) {
  const { t } = useI18n();
  const dayLabel = useDayLabel();
  const time = fmtRange(startMin, durationMin);
  const tag = (o: DatesOption) =>
    o.kind === 'everyOther'
      ? t('book_everyOther')
      : o.kind === 'skip'
        ? t('book_skipDay', { day: dayLabel(o.day ?? '') })
        : '';
  const busyText = (o: AlmostOption) =>
    t('book_busyOn', {
      day: dayLabel(o.busyDate),
      time: o.busyLesson ? fmtRange(o.busyLesson.startMin, o.busyLesson.durationMin) : '',
    }).trim();
  const swapText = (o: AlmostOption) =>
    o.replacement
      ? `${busyText(o)} → ${t('book_replaceWith', { day: dayLabel(o.replacement) })}`
      : `${busyText(o)} → ${t('book_withoutDay', { n: o.dates.length })}`;
  if (!s.times.length && !s.other.length && !s.almost.length) {
    return <Txt muted>{t('book_noSuggestions')}</Txt>;
  }
  return (
    <>
      <Txt variant="heading">{t('book_suggestions')}</Txt>
      {s.times.length ? <Txt variant="label">{t('book_otherTimes')}</Txt> : null}
      {s.times.map((o) => (
        <Option
          key={o.startMin}
          title={fmtRange(o.startMin, durationMin)}
          text={names(o.instructors)}
          onPress={() => onTime(o.startMin)}
        />
      ))}
      {s.other.length ? <Txt variant="label">{t('book_otherDays', { time })}</Txt> : null}
      {s.other.map((o) => (
        <Option
          key={o.dates.join()}
          title={
            o.kind === 'later'
              ? o.dates.map(dayLabel).join(', ')
              : `${tag(o)}: ${o.dates.map(dayLabel).join(', ')}`
          }
          text={names(o.instructors)}
          onPress={() => onDates(o.dates)}
        />
      ))}
      {s.almost.length ? <Txt variant="label">{t('book_almost', { time })}</Txt> : null}
      {s.almost.map((o) => (
        <Fragment key={o.instructor.id}>
          {o.shift !== null ? (
            <Option
              title={fullName(o.instructor)}
              text={`${busyText(o)} → ${t('book_shiftTo', {
                day: dayLabel(o.busyDate),
                time: fmtRange(o.shift, durationMin),
                base: fmtTime(startMin),
              })}`}
              onPress={() => o.shift !== null && onShift(o.busyDate, o.shift, o.instructor)}
            />
          ) : null}
          <Option
            title={fullName(o.instructor)}
            text={swapText(o)}
            onPress={() => onDates(o.dates, o.instructor)}
          />
        </Fragment>
      ))}
    </>
  );
}

/**
 * Series days at their own hour: each one as a removable chip, and "+ Different time
 * for a day" to pick a day of the series, then its hour.
 */
function DayTimes({
  dates,
  dayTimes,
  slots,
  baseStart,
  editing,
  setEditing,
  onSet,
}: {
  dates: string[];
  dayTimes: DayTimesMap;
  slots: number[];
  baseStart: number | null;
  /** undefined = closed, null = choosing the day, a date = choosing its hour. */
  editing: string | null | undefined;
  setEditing: (v: string | null | undefined) => void;
  onSet: (date: string, startMin: number | null) => void;
}) {
  const { t } = useI18n();
  const dayLabel = useDayLabel();
  const moved = dates.filter((d) => dayTimes[d] !== undefined);
  return (
    <>
      {moved.length ? <Txt variant="label">{t('book_dayTimes')}</Txt> : null}
      {moved.length ? (
        <Row>
          {moved.map((d) => (
            <Chip
              key={d}
              label={`${t('book_dayAt', { day: dayLabel(d), time: fmtTime(dayTimes[d]) })}  ✕`}
              selected
              onPress={() => onSet(d, null)}
            />
          ))}
        </Row>
      ) : null}
      {editing === undefined ? (
        baseStart === null ? null : (
          <View style={{ alignItems: 'flex-start' }}>
            <Button title={t('book_addDayTime')} kind="ghost" onPress={() => setEditing(null)} />
          </View>
        )
      ) : editing === null ? (
        <>
          <Txt variant="caption" muted>
            {t('book_pickDay')}
          </Txt>
          <Row>
            {dates.map((d) => (
              <Chip key={d} label={dayLabel(d)} onPress={() => setEditing(d)} />
            ))}
            <Chip label={t('cancel')} onPress={() => setEditing(undefined)} />
          </Row>
        </>
      ) : (
        <>
          <Txt variant="caption" muted>
            {t('book_pickHour', { day: dayLabel(editing) })}
          </Txt>
          <Row>
            {slots.map((s) => (
              <Chip
                key={s}
                label={fmtTime(s)}
                selected={(dayTimes[editing] ?? baseStart) === s}
                onPress={() => {
                  onSet(editing, s);
                  setEditing(undefined);
                }}
              />
            ))}
            <Chip label={t('cancel')} onPress={() => setEditing(undefined)} />
          </Row>
        </>
      )}
    </>
  );
}

function Option({ title, text, onPress }: { title: string; text: string; onPress: () => void }) {
  const th = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        borderWidth: 1.5,
        borderColor: th.primary,
        borderRadius: th.radius,
        padding: space.md,
        gap: 2,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Txt variant="label">{title}</Txt>
      <Txt variant="caption" muted>
        {text}
      </Txt>
    </Pressable>
  );
}

/** Not started yet. Lessons already taught stay: they count in the instructor's pay. */
const isAhead = (l: Lesson) => {
  const today = todayISO();
  return l.date > today || (l.date === today && l.startMin > nowMin());
};

/** Editing one lesson of a series: where it sits, and cancelling the rest in one go. */
function SeriesInfo({ lesson }: { lesson: Lesson }) {
  const { t } = useI18n();
  const dayLabel = useDayLabel();
  const series = useSeriesLessons(lesson.seriesId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = series.data.filter((l) => l.status !== 'cancelled');
  const ahead = open.filter(isAhead);

  const cancelAll = async () => {
    setBusy(true);
    setError(null);
    try {
      await Promise.all(open.filter(isAhead).map((l) => cancelLesson(l.id)));
      goBack();
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <>
      <Txt variant="heading">
        {t('series_label', { i: lesson.seriesIndex ?? 1, n: lesson.seriesCount ?? 1 })}
      </Txt>
      <Txt muted>
        {series.data
          .map((l) => (l.status === 'cancelled' ? `${dayLabel(l.date)} ✕` : dayLabel(l.date)))
          .join(' · ')}
      </Txt>
      <ErrorText text={error ?? series.error} />
      {/* For this lesson alone there is "Cancel lesson" above. */}
      {ahead.some((l) => l.id !== lesson.id) ? (
        <ConfirmButton
          title={t(ahead.length === series.data.length ? 'series_cancelAll' : 'series_cancelRest', {
            n: ahead.length,
          })}
          question={t('series_cancelAsk', { days: ahead.map((l) => dayLabel(l.date)).join(', ') })}
          yes={t('series_cancelYes')}
          onConfirm={cancelAll}
          loading={busy}
          testID="cancel-series"
        />
      ) : null}
    </>
  );
}

/** Firestore doesn't keep the order of an object's fields, so compare by value. */
const guestKey = (g?: LessonGuest | null) =>
  g ? [g.name, g.level, g.ageGroup, g.lang].join('|') : '';

/** Which parts of a lesson an edit changes, for its history entry. */
function changedFields(before: Lesson, next: Partial<LessonInput>): LessonField[] {
  const out: LessonField[] = [];
  if (next.date !== before.date) out.push('date');
  if (next.startMin !== before.startMin) out.push('time');
  if (next.durationMin !== before.durationMin) out.push('duration');
  if (
    next.instructorIds !== undefined &&
    next.instructorIds.join() !== lessonInstructorIds(before).join()
  )
    out.push('instructor');
  if (
    (next.clientId !== undefined && next.clientId !== before.clientId) ||
    (next.clientLang !== undefined && next.clientLang !== (before.clientLang ?? null)) ||
    guestKey(next.guest) !== guestKey(before.guest)
  )
    out.push('client');
  if (next.discipline !== before.discipline) out.push('discipline');
  if (next.participants !== before.participants) out.push('participants');
  if (next.price !== before.price) out.push('price');
  return out;
}

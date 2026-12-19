import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  initializeAuth,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { suggestedPrice } from '@/constants/pricing';

import { auth, db } from './firebase';
import { firebaseConfig } from './firebase-config';
import { whatsappOf } from './phone';
import {
  instructorsCopy,
  type Client,
  type FcmPhone,
  type Lang,
  type LessonAction,
  type LessonChange,
  type LessonField,
  type CancelReason,
  type Lesson,
  type LessonInput,
  type Role,
  type TeachLang,
  type UserProfile,
} from './types';
import type { ScheduleReason, ScheduleRequest, WorkDays } from './work-schedule';

const uid = () => {
  const u = auth.currentUser?.uid;
  if (!u) throw new Error('Not signed in');
  return u;
};

const names = new Map<string, string>();

/** The signed-in user and their display name (read once, then cached). */
async function actor() {
  const id = uid();
  let name = names.get(id);
  if (name === undefined) {
    const p = (await getDoc(doc(db, 'users', id))).data();
    name = p ? `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() : '';
    names.set(id, name);
  }
  return { id, name };
}

/** A history entry. Client clock: serverTimestamp() is not allowed inside arrays. */
function change(
  a: { id: string; name: string },
  action: LessonAction,
  fields?: LessonField[],
  details?: Pick<LessonChange, 'reason' | 'note' | 'from' | 'to'>,
): LessonChange {
  return {
    at: Timestamp.now(),
    by: a.id,
    byName: a.name,
    action,
    ...(fields?.length ? { fields } : {}),
    ...details,
  };
}

// ---------- Clients (staff only) ----------

/**
 * `together`: clients the new one shares a phone or email with. They all end up in one group
 * ("Booked together"), saved in one go with the new card. `all` is the clients list.
 */
export async function createClient(
  input: Omit<Client, 'id'>,
  together: Client[] = [],
  all: Client[] = [],
) {
  const data = { ...input };
  if (!data.email) delete data.email;
  if (!data.notes) delete data.notes;
  if (!data.level) delete data.level;
  if (!data.ageGroup) delete data.ageGroup;
  if (!data.lang) delete data.lang;
  const ref = doc(collection(db, 'clients'));
  const batch = writeBatch(db);
  if (together.length) {
    const by = await actor();
    const groups = together.flatMap((c) => c.groupId ?? []);
    const groupId = groups[0] ?? doc(collection(db, 'clients')).id;
    data.groupId = groupId;
    // Like linkClients: whoever already has a group brings its people along.
    const people = new Map(
      [...together, ...all.filter((c) => c.groupId && groups.includes(c.groupId))].map((c) => [
        c.id,
        c,
      ]),
    );
    for (const c of people.values()) {
      if (c.groupId !== groupId) {
        batch.update(doc(db, 'clients', c.id), { groupId, ...signed(by) });
      }
    }
  }
  batch.set(ref, { ...data, createdAt: serverTimestamp(), createdBy: uid() });
  await batch.commit();
  return ref.id;
}

type ClientFields = Pick<
  Client,
  | 'firstName'
  | 'lastName'
  | 'phone'
  | 'phoneOnWhatsApp'
  | 'whatsapp'
  | 'email'
  | 'notes'
  | 'level'
  | 'ageGroup'
  | 'lang'
>;

const signed = (a: { id: string; name: string }) => ({
  updatedBy: a.id,
  updatedByName: a.name,
  updatedAt: serverTimestamp(),
});

/** Staff edits a client; the change is signed like lesson edits. */
export async function updateClient(id: string, patch: Partial<ClientFields>) {
  const a = await actor();
  return updateDoc(doc(db, 'clients', id), { ...patch, ...signed(a) });
}

/**
 * Puts two clients in one group ("Booked together"). If the other one already has a group, its
 * people come along. `all` is the clients list.
 */
export async function linkClients(a: Client, b: Client, all: Client[]) {
  const by = await actor();
  const groupId = a.groupId ?? b.groupId ?? doc(collection(db, 'clients')).id;
  const ids = new Set([a.id, b.id]);
  if (b.groupId) all.filter((c) => c.groupId === b.groupId).forEach((c) => ids.add(c.id));
  const batch = writeBatch(db);
  for (const id of ids) batch.update(doc(db, 'clients', id), { groupId, ...signed(by) });
  return batch.commit();
}

/** Takes one client out of their group. A group of one is no group, so the last one leaves too. */
export async function unlinkClient(c: Client, group: Client[]) {
  const by = await actor();
  const rest = group.filter((x) => x.id !== c.id);
  const batch = writeBatch(db);
  for (const x of rest.length > 1 ? [c] : [c, ...rest]) {
    batch.update(doc(db, 'clients', x.id), { groupId: deleteField(), ...signed(by) });
  }
  return batch.commit();
}

/** Their past lessons stay, with the copy of the name and phone each one keeps. */
export const deleteClient = (id: string) => deleteDoc(doc(db, 'clients', id));

// ---------- Lessons ----------

/** Staff books a lesson. It is confirmed immediately and the instructor gets a push. */
export async function createLesson(input: Omit<LessonInput, 'createdBy' | 'source' | 'status'>) {
  const a = await actor();
  const ref = await addDoc(collection(db, 'lessons'), {
    ...input,
    status: 'confirmed',
    source: 'admin',
    createdBy: a.id,
    createdByName: a.name,
    createdAt: serverTimestamp(),
    history: [change(a, 'created')],
  });
  return ref.id;
}

/**
 * Staff books the same lesson on several days at once, as one series. Each day has its
 * own start (usually the same). All lessons are written together, so a failure leaves
 * none of them behind.
 */
export async function createLessonSeries(
  input: Omit<LessonInput, 'createdBy' | 'source' | 'status' | 'date' | 'startMin'>,
  days: { date: string; startMin: number }[],
) {
  const a = await actor();
  const batch = writeBatch(db);
  const seriesId = doc(collection(db, 'lessons')).id;
  days.forEach(({ date, startMin }, i) =>
    batch.set(doc(collection(db, 'lessons')), {
      ...input,
      date,
      startMin,
      seriesId,
      seriesIndex: i + 1,
      seriesCount: days.length,
      status: 'confirmed',
      source: 'admin',
      createdBy: a.id,
      createdByName: a.name,
      createdAt: serverTimestamp(),
      history: [change(a, 'created')],
    }),
  );
  await batch.commit();
  return seriesId;
}

/** Instructor reserves a slot for themselves. Shows as pending until staff confirms. */
export async function requestSlot(params: {
  instructor: UserProfile;
  date: string;
  startMin: number;
  durationMin: number;
  note?: string;
}) {
  const { instructor, date, startMin, durationMin, note } = params;
  const a = await actor();
  const lesson: LessonInput = {
    date,
    startMin,
    durationMin,
    ...instructorsCopy([instructor]),
    clientId: null,
    clientName: note?.trim() ?? '',
    clientPhone: '',
    discipline: 'ski',
    participants: 1,
    price: 0,
    status: 'pending',
    source: 'instructor',
    createdBy: a.id,
  };
  await addDoc(collection(db, 'lessons'), {
    ...lesson,
    createdByName: a.name,
    createdAt: serverTimestamp(),
    history: [change(a, 'created')],
  });
}

/**
 * Staff changes a lesson. Every update records who made it: updatedBy/updatedByName
 * for the latest change, plus one appended history entry (firestore.rules require both).
 */
export async function updateLesson(
  id: string,
  patch: Partial<LessonInput> & Pick<Lesson, 'changeRequest' | 'cancelReason' | 'cancelNote'>,
  action: LessonAction = 'edited',
  fields?: LessonField[],
) {
  const a = await actor();
  return updateDoc(doc(db, 'lessons', id), {
    ...patch,
    updatedBy: a.id,
    updatedByName: a.name,
    updatedAt: serverTimestamp(),
    history: arrayUnion(change(a, action, fields)),
  });
}

/**
 * What a reservation should cost: instructors can't set a price (it is saved as 0), so it
 * comes from the price list, unless staff already put one in the lesson.
 */
export const reservationPrice = (l: Lesson) =>
  l.price || suggestedPrice(l.participants, l.durationMin);

/** Staff accepts an instructor's reservation at the price they see on the request. */
export const confirmLesson = (l: Lesson, price: number) =>
  updateLesson(
    l.id,
    { status: 'confirmed', price },
    'confirmed',
    price !== reservationPrice(l) ? ['price'] : undefined,
  );

/**
 * `declined` for an instructor's reservation, `cancelled` for a booked lesson. Also closes
 * the instructor's open request, if any: there is nothing left to answer.
 */
export const cancelLesson = (id: string, action: 'cancelled' | 'declined' = 'cancelled') =>
  updateLesson(id, { status: 'cancelled', changeRequest: null }, action);

// ---------- Instructor change requests ----------

type ChangeAsk = { durationMin: number; participants: number };

const changedFields = (l: ChangeAsk, ask: ChangeAsk): LessonField[] => [
  ...(ask.durationMin !== l.durationMin ? (['duration'] as const) : []),
  ...(ask.participants !== l.participants ? (['participants'] as const) : []),
];

/**
 * Instructor asks to change the length or group size of their lesson. The lesson
 * itself stays as it is until staff approves (firestore.rules allow the instructor
 * to touch only `changeRequest` and one history entry).
 */
export async function requestLessonChange(lesson: Lesson, ask: ChangeAsk) {
  const a = await actor();
  return updateDoc(doc(db, 'lessons', lesson.id), {
    changeRequest: { ...ask, by: a.id, byName: a.name, at: Timestamp.now() },
    history: arrayUnion(
      change(a, 'changeRequested', changedFields(lesson, ask), {
        from: { durationMin: lesson.durationMin, participants: lesson.participants },
        to: { durationMin: ask.durationMin, participants: ask.participants },
      }),
    ),
  });
}

/** Instructor asks staff to cancel their lesson, with a reason. */
export async function requestLessonCancel(lesson: Lesson, reason: CancelReason, note: string) {
  const a = await actor();
  return updateDoc(doc(db, 'lessons', lesson.id), {
    changeRequest: {
      kind: 'cancel',
      reason,
      ...(note.trim() ? { note: note.trim() } : {}),
      durationMin: lesson.durationMin,
      participants: lesson.participants,
      by: a.id,
      byName: a.name,
      at: Timestamp.now(),
    },
    history: arrayUnion(
      change(a, 'cancelRequested', undefined, {
        reason,
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    ),
  });
}

export async function withdrawLessonChange(lessonId: string) {
  const a = await actor();
  return updateDoc(doc(db, 'lessons', lessonId), {
    changeRequest: null,
    history: arrayUnion(change(a, 'changeWithdrawn')),
  });
}

/**
 * The price after the change: recalculated from the price list when the lesson was
 * at list price, otherwise (a discount, a deal) left for staff to adjust by hand.
 */
export function priceAfterChange(l: Lesson, ask: ChangeAsk) {
  if (l.price === suggestedPrice(l.participants, l.durationMin)) {
    return suggestedPrice(ask.participants, ask.durationMin);
  }
  return l.price;
}

/** Staff applies an instructor's change request. */
export function approveLessonChange(l: Lesson) {
  const ask = l.changeRequest;
  if (!ask) return Promise.resolve();
  if (ask.kind === 'cancel') {
    return updateLesson(
      l.id,
      {
        status: 'cancelled',
        changeRequest: null,
        cancelReason: ask.reason ?? 'other',
        ...(ask.note ? { cancelNote: ask.note } : {}),
      },
      'cancelled',
    );
  }
  const price = priceAfterChange(l, ask);
  const fields = changedFields(l, ask);
  if (price !== l.price) fields.push('price');
  return updateLesson(
    l.id,
    { durationMin: ask.durationMin, participants: ask.participants, price, changeRequest: null },
    'changeApproved',
    fields,
  );
}

export const declineLessonChange = (id: string) =>
  updateLesson(id, { changeRequest: null }, 'changeDeclined');

// ---------- Work schedule ----------

/** Instructor picks their work days for a month. Works once per month (firestore.rules). */
export async function saveMonthSchedule(month: string, since: string, days: WorkDays) {
  const a = await actor();
  return setDoc(doc(db, 'schedules', month, 'instructors', a.id), {
    month,
    since,
    instructorName: a.name,
    days,
    createdAt: serverTimestamp(),
  });
}

/** Instructor asks to change days of a month they already saved. */
export async function requestScheduleChange(
  ask: Pick<ScheduleRequest, 'month' | 'changes' | 'before'>,
  reason: ScheduleReason,
  note: string,
) {
  const a = await actor();
  return addDoc(collection(db, 'scheduleRequests'), {
    ...ask,
    instructorId: a.id,
    instructorName: a.name,
    reason,
    ...(note.trim() ? { note: note.trim() } : {}),
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

/**
 * Staff sets an instructor's days without a request: fills in a month they haven't picked
 * (`since` is given then), or changes a saved one. Kept with the requests as 'byStaff', which
 * is also what the instructor's push is sent from. Returns false, changing nothing, when the
 * instructor picked the month themselves in the meantime.
 */
export async function setScheduleByStaff(
  instructor: { id: string; name: string },
  edit: Pick<ScheduleRequest, 'month' | 'changes' | 'before'>,
  note: string,
  since: string | null,
) {
  const a = await actor();
  const ref = doc(db, 'schedules', edit.month, 'instructors', instructor.id);
  const signed = { updatedBy: a.id, updatedByName: a.name, updatedAt: serverTimestamp() };
  return runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists() !== (since === null)) return false;
    tx.set(
      ref,
      {
        ...(since === null
          ? {}
          : {
              month: edit.month,
              since,
              instructorName: instructor.name,
              createdAt: serverTimestamp(),
            }),
        days: edit.changes,
        ...signed,
      },
      { merge: true },
    );
    tx.set(doc(collection(db, 'scheduleRequests')), {
      ...edit,
      instructorId: instructor.id,
      instructorName: instructor.name,
      ...(note.trim() ? { note: note.trim() } : {}),
      status: 'byStaff',
      createdAt: serverTimestamp(),
      answeredBy: a.id,
      answeredByName: a.name,
      answeredAt: serverTimestamp(),
    });
    return true;
  });
}

/**
 * Staff approves or declines a request, or the instructor withdraws it. Approving writes
 * the asked days into the schedule in the same batch, so the two can't get out of step.
 */
export async function answerScheduleRequest(
  r: ScheduleRequest,
  status: 'approved' | 'declined' | 'withdrawn',
) {
  const a = await actor();
  const batch = writeBatch(db);
  batch.update(doc(db, 'scheduleRequests', r.id), {
    status,
    answeredBy: a.id,
    answeredByName: a.name,
    answeredAt: serverTimestamp(),
  });
  if (status === 'approved') {
    batch.set(
      doc(db, 'schedules', r.month, 'instructors', r.instructorId),
      { days: r.changes, updatedBy: a.id, updatedByName: a.name, updatedAt: serverTimestamp() },
      { merge: true },
    );
  }
  return batch.commit();
}

// ---------- Team ----------

let secondaryAuth: Auth | null = null;

/**
 * Creates a sign-in account for a new instructor or admin without signing the
 * current user out: a second Firebase app instance does the sign-up.
 * The staff member then writes the profile with their own permissions.
 */
export async function createStaffAccount(params: {
  email: string;
  password: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string;
  phoneOnWhatsApp: boolean;
  whatsapp: string;
  payPercent?: number;
  sheetName?: string;
  teachLangs?: TeachLang[];
}) {
  const { email, password, ...profile } = params;
  if (!secondaryAuth) {
    const secondary = getApps().some((a) => a.name === 'secondary')
      ? getApp('secondary')
      : initializeApp(firebaseConfig, 'secondary');
    secondaryAuth = initializeAuth(secondary, { persistence: inMemoryPersistence });
    // Demo mode (firebase.ts): never create a real account from the local emulators.
    const emulator = auth.emulatorConfig;
    if (emulator) {
      connectAuthEmulator(
        secondaryAuth,
        `${emulator.protocol}://${emulator.host}:${emulator.port}`,
        { disableWarnings: true },
      );
    }
  }
  const cred = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
  await signOut(secondaryAuth);
  const data: Omit<UserProfile, 'id'> = {
    ...profile,
    email: email.trim(),
    active: true,
    pushTokens: [],
  };
  if (data.payPercent === undefined) delete data.payPercent;
  if (data.sheetName === undefined) delete data.sheetName;
  if (data.teachLangs === undefined) delete data.teachLangs;
  await setDoc(doc(db, 'users', cred.user.uid), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: uid(),
  });
  return cred.user.uid;
}

/**
 * What to save from the "name in the Google Sheet" field. The first name is the default and is
 * stored as '', so the sheet keeps following it if the first name is corrected later.
 */
export const sheetNameToSave = (typed: string | null, firstName: string) => {
  const name = (typed ?? '').trim();
  return name === firstName.trim() ? '' : name;
};

export function updateStaff(
  id: string,
  patch: Partial<Omit<UserProfile, 'id' | 'owner' | 'pushTokens' | 'fcmPhones' | 'online' | 'lastSeenAt'>>,
) {
  return updateDoc(doc(db, 'users', id), patch);
}

/**
 * Staff deletes an instructor or another admin, never the owner (firestore.rules). The profile is
 * emptied rather than removed: past pay is worked out from its `payPercent`. The sign-in goes with
 * it (functions/src/deleted-staff.ts). Requests they were waiting on are closed, there is nobody
 * left to answer.
 */
export async function deleteStaff(id: string) {
  const a = await actor();
  const requests = await getDocs(
    query(collection(db, 'scheduleRequests'), where('instructorId', '==', id)),
  );
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', id), {
    deleted: true,
    deletedBy: a.id,
    deletedByName: a.name,
    deletedAt: serverTimestamp(),
    active: false,
    online: false,
    email: '',
    phone: '',
    phoneOnWhatsApp: false,
    whatsapp: '',
    pushTokens: deleteField(),
    fcmPhones: deleteField(),
  });
  for (const r of requests.docs) {
    if (r.get('status') !== 'pending') continue;
    batch.update(r.ref, {
      status: 'declined',
      answeredBy: a.id,
      answeredByName: a.name,
      answeredAt: serverTimestamp(),
    });
  }
  return batch.commit();
}

/** The number to ring an instructor on, '' when there is none. */
export async function instructorNumber(id: string) {
  const u = (await getDoc(doc(db, 'users', id))).data() as UserProfile | undefined;
  return u ? u.phone || whatsappOf(u) : '';
}

/** Saves this device's Expo push token on the signed-in user's profile. */
export function savePushToken(token: string) {
  return updateDoc(doc(db, 'users', uid()), { pushTokens: arrayUnion(token) });
}

/** An Android phone's Firebase token, next to the Expo one saved by savePushToken. */
export function saveFcmPhone(phone: FcmPhone) {
  return updateDoc(doc(db, 'users', uid()), { fcmPhones: arrayUnion(phone) });
}

/** Signing out: this phone stops getting the user's notifications. */
export function removePushToken(token: string, phone: FcmPhone | null) {
  return updateDoc(doc(db, 'users', uid()), {
    pushTokens: arrayRemove(token),
    ...(phone ? { fcmPhones: arrayRemove(phone) } : {}),
  });
}

/** The signed-in user's UI language. */
export function saveMyLanguage(language: Lang) {
  return updateDoc(doc(db, 'users', uid()), { language });
}

/** Presence heartbeat: see lib/presence.ts. */
export function savePresence(userId: string, online: boolean) {
  return updateDoc(doc(db, 'users', userId), { online, lastSeenAt: serverTimestamp() });
}

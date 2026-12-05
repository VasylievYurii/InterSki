import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  initializeAuth,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

import { auth, db } from './firebase';
import { firebaseConfig } from './firebase-config';
import type { Client, Lang, Lesson, LessonInput, Role, UserProfile } from './types';

const uid = () => {
  const u = auth.currentUser?.uid;
  if (!u) throw new Error('Not signed in');
  return u;
};

// ---------- Clients (staff only) ----------

export async function createClient(input: Omit<Client, 'id'>) {
  const data = { ...input };
  if (!data.email) delete data.email;
  const ref = await addDoc(collection(db, 'clients'), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: uid(),
  });
  return ref.id;
}

export function updateClient(id: string, patch: Partial<Omit<Client, 'id'>>) {
  return updateDoc(doc(db, 'clients', id), patch);
}

// ---------- Lessons ----------

/** Staff books a lesson. It is confirmed immediately and the instructor gets a push. */
export async function createLesson(input: Omit<LessonInput, 'createdBy' | 'source' | 'status'>) {
  const ref = await addDoc(collection(db, 'lessons'), {
    ...input,
    status: 'confirmed',
    source: 'admin',
    createdBy: uid(),
    createdAt: serverTimestamp(),
  });
  return ref.id;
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
  const lesson: LessonInput = {
    date,
    startMin,
    durationMin,
    instructorId: instructor.id,
    instructorName: `${instructor.firstName} ${instructor.lastName}`.trim(),
    clientId: null,
    clientName: note?.trim() ?? '',
    clientPhone: '',
    discipline: 'ski',
    participants: 1,
    price: 0,
    status: 'pending',
    source: 'instructor',
    createdBy: uid(),
  };
  await addDoc(collection(db, 'lessons'), { ...lesson, createdAt: serverTimestamp() });
}

export function updateLesson(id: string, patch: Partial<Omit<Lesson, 'id'>>) {
  return updateDoc(doc(db, 'lessons', id), { ...patch, updatedBy: uid(), updatedAt: serverTimestamp() });
}

export const confirmLesson = (id: string) => updateLesson(id, { status: 'confirmed' });
export const cancelLesson = (id: string) => updateLesson(id, { status: 'cancelled' });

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
  hourlyRate?: number;
}) {
  const { email, password, ...profile } = params;
  if (!secondaryAuth) {
    const secondary = getApps().some((a) => a.name === 'secondary')
      ? getApp('secondary')
      : initializeApp(firebaseConfig, 'secondary');
    secondaryAuth = initializeAuth(secondary, { persistence: inMemoryPersistence });
  }
  const cred = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
  await signOut(secondaryAuth);
  const data: Omit<UserProfile, 'id'> = {
    ...profile,
    email: email.trim(),
    active: true,
    pushTokens: [],
  };
  if (data.hourlyRate === undefined) delete data.hourlyRate;
  await setDoc(doc(db, 'users', cred.user.uid), { ...data, createdAt: serverTimestamp(), createdBy: uid() });
  return cred.user.uid;
}

export function updateStaff(
  id: string,
  patch: Partial<Omit<UserProfile, 'id' | 'pushTokens' | 'online' | 'lastSeenAt'>>,
) {
  return updateDoc(doc(db, 'users', id), patch);
}

/** Saves this device's Expo push token on the signed-in user's profile. */
export function savePushToken(token: string) {
  return updateDoc(doc(db, 'users', uid()), { pushTokens: arrayUnion(token) });
}

/** The signed-in user's UI language. */
export function saveMyLanguage(language: Lang) {
  return updateDoc(doc(db, 'users', uid()), { language });
}

/** Presence heartbeat: see lib/presence.ts. */
export function savePresence(userId: string, online: boolean) {
  return updateDoc(doc(db, 'users', userId), { online, lastSeenAt: serverTimestamp() });
}

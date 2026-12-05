/** admin = reception, boss = owner. Both have full access. */
export type Role = 'admin' | 'boss' | 'instructor';

/** UI language, chosen by each user in Settings. */
export type Lang = 'en' | 'ro';

export const isStaffRole = (role?: Role | null) => role === 'admin' || role === 'boss';

/** Firestore: users/{authUid} */
export type UserProfile = {
  id: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  /** What the school pays the instructor per worked hour, lei. */
  hourlyRate?: number;
  active: boolean;
  pushTokens?: string[];
  language?: Lang;
  /** Presence, written by the app itself (see lib/presence.ts). */
  online?: boolean;
  /** Firestore Timestamp; null for a moment while the server fills it in. */
  lastSeenAt?: { toMillis: () => number } | null;
};

/** Firestore: clients/{id}. Only staff can read. */
export type Client = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  notes?: string;
  /** Last edit (Clients → tap a client). */
  updatedBy?: string;
  updatedByName?: string;
  updatedAt?: { toMillis: () => number } | null;
};

export type LessonStatus = 'pending' | 'confirmed' | 'cancelled';

/** Firestore Timestamp, or null for a moment while the server fills it in. */
type Stamp = { toMillis: () => number } | null;

export type LessonAction = 'created' | 'edited' | 'confirmed' | 'declined' | 'cancelled';
/** What an edit touched, shown in the lesson history. */
export type LessonField =
  | 'date'
  | 'time'
  | 'duration'
  | 'instructor'
  | 'client'
  | 'discipline'
  | 'participants'
  | 'price';

/** One entry of lessons/{id}.history: who did what, and when. Append-only (firestore.rules). */
export type LessonChange = {
  at: Stamp;
  by: string;
  /** Name at the time of the change, so it survives renames and removed accounts. */
  byName: string;
  action: LessonAction;
  fields?: LessonField[];
};
export type Discipline = 'ski' | 'snowboard';

/**
 * Firestore: lessons/{id}
 * Client name and phone are copied in, so instructors can see who they teach
 * without read access to the clients collection.
 */
export type Lesson = {
  id: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  /** Minutes from midnight. */
  startMin: number;
  durationMin: number;
  instructorId: string | null;
  instructorName: string;
  clientId: string | null;
  clientName: string;
  clientPhone: string;
  discipline: Discipline;
  participants: number;
  /** Total the client pays, lei. */
  price: number;
  /** pending = instructor reserved it, waiting for admin or boss. */
  status: LessonStatus;
  source: 'admin' | 'instructor';
  note?: string;
  createdBy: string;
  createdByName?: string;
  createdAt?: Stamp;
  updatedBy?: string;
  updatedByName?: string;
  updatedAt?: Stamp;
  /** Oldest first. Lessons booked before the history existed have none. */
  history?: LessonChange[];
};

export type LessonInput = Omit<
  Lesson,
  'id' | 'createdByName' | 'createdAt' | 'updatedBy' | 'updatedByName' | 'updatedAt' | 'history'
>;

/** Firestore: settings/schedule */
export type ScheduleSettings = {
  dayStartMin: number;
  dayEndMin: number;
  slotMin: number;
};

export const DEFAULT_SCHEDULE: ScheduleSettings = {
  dayStartMin: 9 * 60,
  dayEndMin: 17 * 60,
  slotMin: 60,
};

export const fullName = (p: { firstName: string; lastName: string }) =>
  `${p.firstName} ${p.lastName}`.trim();

/** Empty counts as valid: email is optional for clients. */
export const isValidEmail = (s: string) => !s.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

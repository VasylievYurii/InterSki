/** admin = reception and owner (full access); instructor = own lessons only. */
export type Role = 'admin' | 'instructor';

/** UI language, chosen by each user in Settings. */
export type Lang = 'en' | 'ro';

/** Languages an instructor can teach in (labels: teach_<code> in i18n). */
export const TEACH_LANGS = [
  'ro',
  'en',
  'de',
  'fr',
  'it',
  'es',
  'hu',
  'ru',
  'uk',
  'pl',
  'cs',
  'bg',
  'sr',
  'el',
  'tr',
  'he',
  'ar',
  'nl',
  'pt',
] as const;
export type TeachLang = (typeof TEACH_LANGS)[number];
/** Short form for tight places, next to an instructor's name. */
export const langCode = (l: TeachLang) =>
  (({ uk: 'ua', cs: 'cz', el: 'gr' }) as Partial<Record<TeachLang, string>>)[l]?.toUpperCase() ??
  l.toUpperCase();

/** What a new instructor starts with. */
export const DEFAULT_TEACH_LANGS: TeachLang[] = ['ro', 'en'];

/** i18n key for a user's role label: the owner shows as "Admin". */
export const roleLabelKey = (u: Pick<UserProfile, 'role' | 'owner'>) =>
  u.owner ? ('role_owner' as const) : (`role_${u.role}` as const);

export const isStaffRole = (role?: Role | null) => role === 'admin';

/** Firestore: users/{authUid} */
export type UserProfile = {
  id: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string;
  /** The phone number above is on WhatsApp. */
  phoneOnWhatsApp?: boolean;
  /** A separate WhatsApp number, when the phone isn't on WhatsApp. Empty = none. */
  whatsapp?: string;
  email: string;
  /** Instructor's share of the price of each lesson they teach, percent (0–100). */
  payPercent?: number;
  /** Earlier shares, oldest first: lessons before a date keep theirs (lib/percent.ts). */
  payHistory?: PastPercent[];
  /** Instructor: languages they teach in, best first. Missing = not filled in yet. */
  teachLangs?: TeachLang[];
  active: boolean;
  /**
   * How the instructor is named in column A of the backup Google Sheet, when it isn't their
   * first name (functions/src/sheet-sync.ts). Empty = matched by first, last or full name.
   */
  sheetName?: string;
  /**
   * The school's owner. Set by hand in the Firebase console, never from the app;
   * other staff can't change or disable this account (firestore.rules).
   */
  owner?: boolean;
  /**
   * Staff deleted this person: no sign-in, no contact details, hidden everywhere. The name
   * and the pay share stay, because pay for past lessons is worked out from them (Statistics).
   */
  deleted?: boolean;
  pushTokens?: string[];
  /** Android phones among pushTokens, reached through Firebase directly (functions/src/push.ts). */
  fcmPhones?: FcmPhone[];
  language?: Lang;
  /** Presence, written by the app itself (see lib/presence.ts). */
  online?: boolean;
  /** Firestore Timestamp; null for a moment while the server fills it in. */
  lastSeenAt?: { toMillis: () => number } | null;
};

/** The share that applied to lessons before this date (YYYY-MM-DD). */
export type PastPercent = { before: string; percent: number };

export type FcmPhone = { expo: string; fcm: string };

/** How well the client skis or rides, so the instructor knows where to start. */
export type SkiLevel = 'first' | 'beginner' | 'intermediate' | 'advanced';
export const SKI_LEVELS: SkiLevel[] = ['first', 'beginner', 'intermediate', 'advanced'];
export type AgeGroup = 'child' | 'adult';
export const AGE_GROUPS: AgeGroup[] = ['child', 'adult'];

/** Firestore: clients/{id}. Only staff can read. */
export type Client = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  /** The phone number above is on WhatsApp. */
  phoneOnWhatsApp?: boolean;
  /** A separate WhatsApp number, when the phone isn't on WhatsApp. Empty = none. */
  whatsapp?: string;
  email?: string;
  level?: SkiLevel | null;
  ageGroup?: AgeGroup | null;
  /** The language the client wants to be taught in. */
  lang?: TeachLang | null;
  /** For the instructor: copied onto the client's lessons. */
  notes?: string;
  /** Same on everyone who was booked together (family, friends): their cards link to each other. */
  groupId?: string;
  /** Last edit (Clients → tap a client). */
  updatedBy?: string;
  updatedByName?: string;
  updatedAt?: { toMillis: () => number } | null;
};

export type LessonStatus = 'pending' | 'confirmed' | 'cancelled';

/** Firestore Timestamp, or null for a moment while the server fills it in. */
type Stamp = { toMillis: () => number } | null;

export type LessonAction =
  | 'created'
  | 'edited'
  | 'confirmed'
  | 'declined'
  | 'cancelled'
  | 'changeRequested'
  | 'cancelRequested'
  | 'changeWithdrawn'
  | 'changeApproved'
  | 'changeDeclined';
/** What an edit touched, shown in the lesson history. */
export type LessonField =
  'date' | 'time' | 'duration' | 'instructor' | 'client' | 'discipline' | 'participants' | 'price';

/** One entry of lessons/{id}.history: who did what, and when. Append-only (firestore.rules). */
export type LessonChange = {
  at: Stamp;
  by: string;
  /** Name at the time of the change, so it survives renames and removed accounts. */
  byName: string;
  action: LessonAction;
  fields?: LessonField[];
  /** What an instructor wrote in a request: kept here because answering clears `changeRequest`. */
  reason?: CancelReason;
  note?: string;
  /** Length and group size before, and as asked for. */
  from?: LessonSize;
  to?: LessonSize;
};
export type LessonSize = { durationMin: number; participants: number };
export type Discipline = 'ski' | 'snowboard';

/** Why an instructor asks to cancel a lesson (labels: cancel_<reason> in i18n). */
export const CANCEL_REASONS = [
  'clientCancelled',
  'clientNoShow',
  'clientIll',
  'weather',
  'liftsClosed',
  'instructorIll',
  'other',
] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];

/**
 * An instructor asks to change a lesson's length or group size (kind 'change',
 * the default) or to cancel it (kind 'cancel', with a reason). Nothing changes
 * until staff approves it (Requests tab); declining just clears it.
 */
export type ChangeRequest = {
  kind?: 'change' | 'cancel';
  reason?: CancelReason;
  /** Free text; required when reason is 'other'. */
  note?: string;
  durationMin: number;
  participants: number;
  by: string;
  byName: string;
  at: Stamp;
};

/**
 * Who comes to a lesson that the client booked for someone else, a friend without a number of
 * their own. The client stays the contact; nothing here is saved on the client.
 */
export type LessonGuest = {
  name: string;
  level: SkiLevel | null;
  ageGroup: AgeGroup | null;
  lang: TeachLang | null;
};

/**
 * Firestore: lessons/{id}
 * Client name, phone, level, age group, language and notes are copied in, so instructors
 * can see who they teach without read access to the clients collection.
 */
export type Lesson = {
  id: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  /** Minutes from midnight. */
  startMin: number;
  durationMin: number;
  /** The lead instructor (the first of `instructorIds`); only they can ask for changes. */
  instructorId: string | null;
  /** Every instructor's name, comma separated, in `instructorIds` order. */
  instructorName: string;
  /**
   * All instructors teaching the lesson, lead first (a big group can have several).
   * Missing on lessons booked before this existed: then just `instructorId`.
   */
  instructorIds?: string[];
  clientId: string | null;
  clientName: string;
  clientPhone: string;
  /** The client's number to message on WhatsApp ('' = not on WhatsApp). */
  clientWhatsApp?: string;
  clientLevel?: SkiLevel | null;
  clientAge?: AgeGroup | null;
  clientLang?: TeachLang | null;
  clientNotes?: string;
  /** null or missing = the client themselves. */
  guest?: LessonGuest | null;
  discipline: Discipline;
  participants: number;
  /** Total the client pays, lei. */
  price: number;
  /** pending = instructor reserved it, waiting for admin. */
  status: LessonStatus;
  source: 'admin' | 'instructor';
  note?: string;
  /** Instructor's proposed change, waiting for staff. null or missing = none. */
  changeRequest?: ChangeRequest | null;
  /** Set when staff approves an instructor's cancel request. */
  cancelReason?: CancelReason | null;
  cancelNote?: string;
  createdBy: string;
  createdByName?: string;
  createdAt?: Stamp;
  updatedBy?: string;
  updatedByName?: string;
  updatedAt?: Stamp;
  /** Oldest first. Lessons booked before the history existed have none. */
  history?: LessonChange[];
  /** Booked together as a series (same client, instructor and time on several days). */
  seriesId?: string;
  /** Position in the series, 1-based, and how many lessons it had when booked. */
  seriesIndex?: number;
  seriesCount?: number;
};

export type LessonInput = Omit<
  Lesson,
  | 'id'
  | 'createdByName'
  | 'createdAt'
  | 'updatedBy'
  | 'updatedByName'
  | 'updatedAt'
  | 'history'
  | 'changeRequest'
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

/** The client fields a lesson keeps a copy of (see Lesson). No undefined: Firestore rejects it. */
export const clientCopy = (c: Omit<Client, 'id'> & { id: string | null }) => ({
  clientId: c.id,
  clientName: fullName(c),
  clientPhone: c.phone,
  clientWhatsApp: (c.phoneOnWhatsApp ? c.phone : c.whatsapp) || '',
  clientLevel: c.level ?? null,
  clientAge: c.ageGroup ?? null,
  clientLang: c.lang ?? null,
  clientNotes: c.notes ?? '',
});

/** Who comes to the lesson, for a card's title. */
export const lessonWho = (l: Pick<Lesson, 'guest' | 'clientName'>) => l.guest?.name || l.clientName;

/** The same in one line, with the contact: "Maria (Stepan)". */
export const lessonName = (l: Pick<Lesson, 'guest' | 'clientName'>) =>
  l.guest && l.clientName ? `${l.guest.name} (${l.clientName})` : lessonWho(l);

/** Everyone teaching a lesson, lead first. */
export const lessonInstructorIds = (l: Pick<Lesson, 'instructorId' | 'instructorIds'>) =>
  l.instructorIds?.length ? l.instructorIds : l.instructorId ? [l.instructorId] : [];

/**
 * The other days on which an instructor of this lesson teaches the same person. `upcoming` is
 * where to look: lessons from today on. A friend the client booked for is another person.
 */
export const otherDaysTogether = (l: Lesson, upcoming: Lesson[]) => {
  if (!l.clientId) return [];
  const guest = (x: Lesson) => x.guest?.name.trim().toLowerCase() ?? '';
  const ids = lessonInstructorIds(l);
  return upcoming
    .filter(
      (x) =>
        x.clientId === l.clientId &&
        x.date !== l.date &&
        x.status !== 'cancelled' &&
        guest(x) === guest(l) &&
        lessonInstructorIds(x).some((id) => ids.includes(id)),
    )
    .map((x) => x.date);
};

/** The instructor fields of a lesson taught by `list` (lead first). */
export const instructorsCopy = (list: Pick<UserProfile, 'id' | 'firstName' | 'lastName'>[]) => ({
  instructorId: list[0]?.id ?? null,
  instructorIds: list.map((i) => i.id),
  instructorName: list.map(fullName).join(', '),
});

export const fullName = (p: { firstName: string; lastName: string }) =>
  `${p.firstName} ${p.lastName}`.trim();

/** Empty counts as valid: email is optional for clients. */
export const isValidEmail = (s: string) => !s.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

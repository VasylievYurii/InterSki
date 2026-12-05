/** admin = reception, boss = owner. Both have full access. */
export type Role = 'admin' | 'boss' | 'instructor';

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
};

/** Firestore: clients/{id}. Only staff can read. */
export type Client = {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  notes?: string;
};

export type LessonStatus = 'pending' | 'confirmed' | 'cancelled';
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
};

export type LessonInput = Omit<Lesson, 'id'>;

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

/** English strings. ro.ts must have exactly the same keys (enforced by its type). Use {name} for variables. */
export const en = {
  // Common
  signOut: 'Sign out',
  cancel: 'Cancel',
  add: 'Add',
  create: 'Create',
  change: 'Change',
  firstName: 'First name',
  lastName: 'Last name',
  phone: 'Phone',
  email: 'Email',
  search: 'Search',
  ski: 'Ski',
  snowboard: 'Snowboard',
  people: '{n} people',
  noClient: 'No client',
  hours: '{n} h',

  // Roles and statuses
  role_instructor: 'Instructor',
  role_admin: 'Administrator',
  role_boss: 'Boss',
  status_confirmed: 'Confirmed',
  status_pending: 'Awaiting confirmation',
  status_cancelled: 'Cancelled',

  // Sign in / no access
  signIn_title: 'Lesson schedule',
  signIn_password: 'Password',
  signIn_submit: 'Sign in',
  signIn_wrong: 'Wrong email or password',
  signIn_notConfigured: 'Firebase is not configured yet: fill in .env (see README).',
  signIn_hint: 'Accounts are created by an administrator in the Team tab.',
  signIn_or: 'or',
  signIn_google: 'Continue with Google',
  signIn_googleNoAccount: 'There is no InterSki account for {email}. Ask an administrator to create one with this email, then sign in with Google again.',
  signIn_googlePassword: 'This email already signs in with a password. Use your email and password instead.',
  signIn_googleBlocked: 'The browser blocked the Google window. Allow pop-ups for this site and try again.',
  signIn_googleFailed: 'Google sign-in did not work. Please try again.',
  noAccess_title: 'No access',
  noAccess_text: 'The account {email} is not set up or has been disabled. Please contact an administrator.',

  // Settings
  settings: 'Settings',
  settings_signedInAs: 'Signed in as',
  settings_language: 'Language',

  // Staff tabs
  tab_schedule: 'Schedule',
  tab_requests: 'Requests',
  tab_clients: 'Clients',
  tab_team: 'Team',
  tab_stats: 'Statistics',

  // Schedule
  calendar_prev: 'Previous month',
  calendar_next: 'Next month',
  calendar_lessons: '{n} lessons',
  calendar_today: 'Today',
  schedule_addLesson: '+ Lesson',
  schedule_freeTime: 'Free time',
  schedule_freeHint: 'The number on a slot is how many instructors are free. Tap it to book a client.',
  schedule_busy: 'booked',
  schedule_freeCount: 'free: {n}',
  schedule_lessons: 'Lessons ({n})',
  schedule_empty: 'No lessons on this day',
  schedule_noInstructor: 'No instructor assigned',

  // Requests
  requests_hint: 'Instructors reserve time for themselves. It appears in the schedule after you confirm it.',
  requests_empty: 'No new requests',
  requests_note: 'Note: {note}',
  requests_confirm: 'Confirm',
  requests_decline: 'Decline',

  // Clients
  clients_new: 'New client',
  clients_emailOptional: 'Email (optional)',
  clients_empty: 'No clients found',
  clients_invalidEmail: 'Check the email address',

  // Team
  team_newAccount: 'New account',
  team_loginEmail: 'Email (login)',
  team_tempPassword: 'Temporary password (min. 6)',
  team_hourlyRate: 'Instructor pay, lei/h',
  team_perHour: '{n} lei/h',
  team_pushOn: 'Notifications on',
  team_pushOff: 'Notifications not enabled yet',
  team_disabled: 'DISABLED',
  team_disable: 'Disable access',
  team_enable: 'Enable access',
  team_onlineNow: 'Online now',
  team_nobodyOnline: 'No instructors online',

  // Presence
  presence_online: 'Online',
  presence_never: 'Never signed in',
  presence_justNow: 'Last seen just now',
  presence_minutes: 'Last seen {n} min ago',
  presence_today: 'Last seen today at {time}',
  presence_yesterday: 'Last seen yesterday at {time}',
  presence_date: 'Last seen {date}',

  // Statistics
  stats_revenue: 'Revenue',
  stats_worked: 'Worked',
  stats_lessons: 'Lessons',
  stats_instructors: 'Instructors',
  stats_noWorked: 'No lessons worked yet',
  stats_toPay: '{n} lei to pay',
  stats_instructorLine: '{hours} · lessons: {count} · brought in {revenue} lei',
  stats_clients: 'Clients',
  stats_noData: 'No data',
  stats_clientLine: '{phone} · lessons: {count}',
  stats_activeInstructors: 'Active instructors: {names}',

  // Booking
  book_title: 'New lesson',
  book_step1: '1. Day and time',
  book_step2: '2. Client',
  book_step3: '3. Lesson',
  book_step4: '4. Instructor',
  book_searchClient: 'Search by name, phone or email',
  book_orNewClient: 'Or a new client:',
  book_private: 'Private',
  book_price: 'Price, lei (from the price list, can be changed)',
  book_pickTimeFirst: 'Pick a time first',
  book_noFreeInstructors: 'No instructors are free at this time. You can save without an instructor.',
  book_instructorBusy: 'This instructor is already busy at the selected time',
  book_save: 'Book',

  // Instructor
  me_hello: 'Hi, {name}!',
  me_pushOff: 'Notifications are off: {reason}',
  me_nextToday: 'NEXT LESSON',
  me_nextOn: 'NEXT: {date}',
  me_privateLesson: 'private',
  me_call: 'Call {phone}',
  me_myReservation: 'My reservation',
  me_reservation: 'Reservation',
  me_free: '{time} · free',
  me_reserve: 'Reserve',
  me_note: "Note (client's name, optional)",
  me_overlap: 'Overlaps with another of your lessons',
  me_send: 'Send for confirmation',

  // Push setup
  push_deviceOnly: 'Notifications only work on a real phone',
  push_allow: 'Allow notifications in the phone settings',
  push_noProject: 'EAS projectId is not configured (see README)',
  push_webOnly: 'Notifications are available in the mobile app',
  push_channel: 'New lessons',
};

export type StringKey = keyof typeof en;

import type { StringKey } from './en';

/** Romanian strings. Same keys as en.ts. */
export const ro: Record<StringKey, string> = {
  // Common
  signOut: 'Deconectare',
  cancel: 'Anulează',
  add: 'Adaugă',
  create: 'Creează',
  change: 'Schimbă',
  firstName: 'Prenume',
  lastName: 'Nume',
  phone: 'Telefon',
  email: 'Email',
  search: 'Caută',
  ski: 'Schi',
  snowboard: 'Snowboard',
  people: '{n} persoane',
  noClient: 'Fără client',
  hours: '{n} h',

  // Roles and statuses
  role_instructor: 'Instructor',
  role_admin: 'Administrator',
  role_boss: 'Șef',
  status_confirmed: 'Confirmat',
  status_pending: 'Așteaptă confirmarea',
  status_cancelled: 'Anulat',

  // Sign in / no access
  signIn_title: 'Programul lecțiilor',
  signIn_password: 'Parolă',
  signIn_submit: 'Autentificare',
  signIn_wrong: 'Email sau parolă greșită',
  signIn_notConfigured: 'Firebase nu este încă configurat: completați .env (vezi README).',
  signIn_hint: 'Conturile sunt create de un administrator în secțiunea Echipă.',
  signIn_or: 'sau',
  signIn_google: 'Continuă cu Google',
  signIn_googleNoAccount: 'Nu există un cont InterSki pentru {email}. Rugați un administrator să creeze unul cu acest email, apoi conectați-vă din nou cu Google.',
  signIn_googlePassword: 'Acest email se conectează deja cu parolă. Folosiți emailul și parola.',
  signIn_googleBlocked: 'Browserul a blocat fereastra Google. Permiteți ferestrele pop-up pentru acest site și încercați din nou.',
  signIn_googleFailed: 'Conectarea cu Google nu a reușit. Încercați din nou.',
  noAccess_title: 'Fără acces',
  noAccess_text: 'Contul {email} nu este configurat sau a fost dezactivat. Contactați un administrator.',

  // Settings
  settings: 'Setări',
  settings_signedInAs: 'Conectat ca',
  settings_language: 'Limba',

  // Staff tabs
  tab_schedule: 'Program',
  tab_requests: 'Cereri',
  tab_clients: 'Clienți',
  tab_team: 'Echipă',
  tab_stats: 'Statistici',

  // Schedule
  calendar_prev: 'Luna anterioară',
  calendar_next: 'Luna următoare',
  calendar_lessons: '{n} lecții',
  calendar_today: 'Azi',
  schedule_addLesson: '+ Lecție',
  schedule_freeTime: 'Timp liber',
  schedule_freeHint: 'Numărul de pe interval arată câți instructori sunt liberi. Apăsați pentru a programa un client.',
  schedule_busy: 'ocupat',
  schedule_freeCount: 'liberi: {n}',
  schedule_lessons: 'Lecții ({n})',
  schedule_empty: 'Nicio lecție în această zi',
  schedule_noInstructor: 'Niciun instructor alocat',

  // Requests
  requests_hint: 'Instructorii își rezervă singuri timp. Apare în program după ce confirmați.',
  requests_empty: 'Nicio cerere nouă',
  requests_note: 'Notă: {note}',
  requests_confirm: 'Confirmă',
  requests_decline: 'Respinge',

  // Clients
  clients_new: 'Client nou',
  clients_emailOptional: 'Email (opțional)',
  clients_empty: 'Niciun client găsit',
  clients_invalidEmail: 'Verificați adresa de email',

  // Team
  team_newAccount: 'Cont nou',
  team_loginEmail: 'Email (autentificare)',
  team_tempPassword: 'Parolă temporară (min. 6)',
  team_hourlyRate: 'Plata instructorului, lei/h',
  team_perHour: '{n} lei/h',
  team_pushOn: 'Notificări activate',
  team_pushOff: 'Notificările nu sunt încă activate',
  team_disabled: 'DEZACTIVAT',
  team_disable: 'Dezactivează accesul',
  team_enable: 'Activează accesul',
  team_onlineNow: 'Online acum',
  team_nobodyOnline: 'Niciun instructor online',

  // Presence
  presence_online: 'Online',
  presence_never: 'Nu s-a conectat niciodată',
  presence_justNow: 'Văzut chiar acum',
  presence_minutes: 'Văzut acum {n} min',
  presence_today: 'Văzut azi la {time}',
  presence_yesterday: 'Văzut ieri la {time}',
  presence_date: 'Văzut pe {date}',

  // Statistics
  stats_revenue: 'Încasări',
  stats_worked: 'Lucrat',
  stats_lessons: 'Lecții',
  stats_instructors: 'Instructori',
  stats_noWorked: 'Nicio lecție efectuată încă',
  stats_toPay: '{n} lei de plată',
  stats_instructorLine: '{hours} · lecții: {count} · încasări {revenue} lei',
  stats_clients: 'Clienți',
  stats_noData: 'Nu există date',
  stats_clientLine: '{phone} · lecții: {count}',
  stats_activeInstructors: 'Instructori activi: {names}',

  // Booking
  book_title: 'Lecție nouă',
  book_step1: '1. Ziua și ora',
  book_step2: '2. Client',
  book_step3: '3. Lecția',
  book_step4: '4. Instructor',
  book_searchClient: 'Caută după nume, telefon sau email',
  book_orNewClient: 'Sau un client nou:',
  book_private: 'Individual',
  book_price: 'Preț, lei (din lista de prețuri, se poate modifica)',
  book_pickTimeFirst: 'Alegeți mai întâi ora',
  book_noFreeInstructors: 'Niciun instructor liber la această oră. Puteți salva fără instructor.',
  book_instructorBusy: 'Acest instructor este deja ocupat la ora aleasă',
  book_save: 'Programează',

  // Instructor
  me_hello: 'Salut, {name}!',
  me_pushOff: 'Notificările sunt oprite: {reason}',
  me_nextToday: 'URMĂTOAREA LECȚIE',
  me_nextOn: 'URMĂTOAREA: {date}',
  me_privateLesson: 'individual',
  me_call: 'Sună {phone}',
  me_myReservation: 'Rezervarea mea',
  me_reservation: 'Rezervare',
  me_free: '{time} · liber',
  me_reserve: 'Rezervă',
  me_note: 'Notă (numele clientului, opțional)',
  me_overlap: 'Se suprapune cu o altă lecție a dumneavoastră',
  me_send: 'Trimite spre confirmare',

  // Push setup
  push_deviceOnly: 'Notificările funcționează doar pe un telefon real',
  push_allow: 'Permiteți notificările în setările telefonului',
  push_noProject: 'EAS projectId nu este configurat (vezi README)',
  push_webOnly: 'Notificările sunt disponibile în aplicația mobilă',
  push_channel: 'Lecții noi',
};

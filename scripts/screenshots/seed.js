// Fills the local Firebase emulators with made-up demo data for App Store screenshots.
// Never touches the real project: it refuses to run unless both emulator hosts are set.
// Run through scripts/screenshots/run.sh, which starts the emulators first.
const path = require('path');
const admin = require(path.join(__dirname, '../../functions/node_modules/firebase-admin'));

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error('Emulator hosts not set: refusing to seed a real project');
}

const DAY = process.env.DEMO_DAY || '2026-12-14';
const PASSWORD = 'demo-password-123';
admin.initializeApp({ projectId: 'demo-interski' });
const db = admin.firestore();
const { Timestamp, FieldValue } = admin.firestore;

const addDays = (iso, n) => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const at = (iso, hh, mm = 0) =>
  Timestamp.fromDate(
    new Date(`${iso}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+02:00`),
  );

const staff = [
  {
    id: 'admin1',
    first: 'Ana',
    last: 'Popescu',
    role: 'admin',
    owner: true,
    email: 'ana@demo.test',
  },
  { id: 'admin2', first: 'Cristina', last: 'Radu', role: 'admin', email: 'cristina@demo.test' },
];
const instructors = [
  { id: 'i_andrei', first: 'Andrei', last: 'Ionescu', email: 'andrei@demo.test', online: true },
  { id: 'i_elena', first: 'Elena', last: 'Stan', email: 'elena@demo.test', online: true },
  {
    id: 'i_mihai',
    first: 'Mihai',
    last: 'Dumitru',
    email: 'mihai@demo.test',
    online: false,
    seenMin: 35,
  },
  { id: 'i_ioana', first: 'Ioana', last: 'Marin', email: 'ioana@demo.test', online: true },
  {
    id: 'i_radu',
    first: 'Radu',
    last: 'Constantin',
    email: 'radu@demo.test',
    online: false,
    seenMin: 180,
  },
  { id: 'i_vlad', first: 'Vlad', last: 'Georgescu', email: 'vlad@demo.test', online: true },
];
const NOTES_RO = [
  'Prima dată pe pârtii roșii, puțin emoționată.',
  '6 ani. Schiuri închiriate la Kanzel.',
  'Vorbește germană și engleză.',
  'Vrea carving și bazele off-piste.',
  'Doi copii, 7 și 9 ani.',
  'Snowboard, stance goofy.',
  '',
  '10 ani, vine cu tatăl lui.',
  'Întâlnire: biroul școlii de schi.',
  'Grup de prieteni din Cluj.',
];
const clients = [
  ['c1', 'Maria', 'Enache', 'beginner', 'adult', 'First time on red slopes, a bit nervous.'],
  ['c2', 'Luca', 'Petrescu', 'first', 'child', 'Age 6. Rental skis at Kanzel.'],
  ['c3', 'Sophie', 'Müller', 'intermediate', 'adult', 'Speaks German and English.'],
  ['c4', 'Tudor', 'Neagu', 'advanced', 'adult', 'Wants carving and off-piste basics.'],
  ['c5', 'Familia', 'Vasilescu', 'first', 'child', 'Two kids, 7 and 9.'],
  ['c6', 'James', 'Carter', 'beginner', 'adult', 'Snowboard, goofy stance.'],
  ['c7', 'Irina', 'Toma', 'intermediate', 'adult', ''],
  ['c8', 'Matei', 'Stoica', 'beginner', 'child', 'Age 10, with his father.'],
  ['c9', 'Alexandra', 'Pop', 'first', 'adult', 'Meeting point: Ski School desk.'],
  ['c10', 'Daniel', 'Moldovan', 'intermediate', 'adult', 'Group of friends from Cluj.'],
].map(([id, first, last, level, age, notes], i) => ({
  id,
  first,
  last,
  level,
  age,
  notes: process.env.DEMO_LANG === 'ro' ? NOTES_RO[i] : notes,
  phone: `+40 7${String(21 + i).padStart(2, '0')} 555 ${String(100 + i * 7)}`,
}));

const price = (n, min) => {
  const h = min / 60;
  if (n <= 1) return Math.round(200 * h);
  return Math.round(({ 2: 150, 3: 130 }[n] ?? 110) * n * h);
};

const byId = Object.fromEntries([...staff, ...instructors].map((u) => [u.id, u]));
const cById = Object.fromEntries(clients.map((c) => [c.id, c]));
const name = (u) => `${u.first} ${u.last}`;

function lesson(date, instr, client, h, m, dur, n, extra = {}) {
  const ids = Array.isArray(instr) ? instr : [instr];
  const c = cById[client];
  return {
    date,
    startMin: h * 60 + m,
    durationMin: dur,
    instructorId: ids[0],
    instructorIds: ids,
    instructorName: ids.map((i) => name(byId[i])).join(', '),
    clientId: c.id,
    clientName: `${c.first} ${c.last}`,
    clientPhone: c.phone,
    clientWhatsApp: c.phone,
    clientLevel: c.level,
    clientAge: c.age,
    clientNotes: c.notes,
    discipline: extra.discipline ?? 'ski',
    participants: n,
    price: extra.price ?? price(n, dur),
    status: extra.status ?? 'confirmed',
    source: extra.status === 'pending' ? 'instructor' : 'admin',
    createdBy: extra.status === 'pending' ? ids[0] : 'admin1',
    createdByName: extra.status === 'pending' ? name(byId[ids[0]]) : 'Ana Popescu',
    createdAt: at(addDays(date, -2), 18, 20),
    history: [
      { at: at(addDays(date, -2), 18, 20), by: 'admin1', byName: 'Ana Popescu', action: 'created' },
    ],
    changeRequest: extra.changeRequest ?? null,
  };
}

async function main() {
  for (const u of [...staff, ...instructors]) {
    await admin
      .auth()
      .createUser({ uid: u.id, email: u.email, password: PASSWORD, displayName: name(u) });
    const now = new Date(`${DAY}T08:40:00+02:00`).getTime();
    await db.doc(`users/${u.id}`).set({
      role: u.role ?? 'instructor',
      firstName: u.first,
      lastName: u.last,
      phone: `+40 744 555 ${String(200 + Object.keys(byId).indexOf(u.id) * 11)}`,
      phoneOnWhatsApp: true,
      email: u.email,
      ...(u.role ? {} : { payPercent: 40 }),
      active: true,
      ...(u.owner ? { owner: true } : {}),
      language: process.env.DEMO_LANG || 'en',
      online: u.online ?? true,
      lastSeenAt: Timestamp.fromMillis(now - (u.seenMin ?? 1) * 60_000),
    });
  }
  for (const c of clients) {
    await db.doc(`clients/${c.id}`).set({
      firstName: c.first,
      lastName: c.last,
      phone: c.phone,
      phoneOnWhatsApp: true,
      email: '',
      level: c.level,
      ageGroup: c.age,
      notes: c.notes,
      createdBy: 'admin1',
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  await db.doc('settings/schedule').set({ dayStartMin: 9 * 60, dayEndMin: 17 * 60, slotMin: 60 });

  const D = DAY;
  const L = [
    // The demo day: a busy Monday.
    lesson(D, 'i_andrei', 'c1', 10, 0, 120, 1),
    lesson(D, 'i_andrei', 'c5', 13, 0, 120, 3),
    lesson(D, 'i_andrei', 'c9', 15, 30, 60, 1, { status: 'pending' }),
    lesson(D, 'i_elena', 'c2', 9, 0, 120, 1),
    lesson(D, 'i_elena', 'c3', 12, 0, 180, 2),
    lesson(D, 'i_mihai', 'c6', 10, 0, 120, 1, { discipline: 'snowboard' }),
    lesson(D, 'i_mihai', 'c10', 14, 0, 120, 4, {
      discipline: 'snowboard',
      changeRequest: {
        kind: 'change',
        durationMin: 180,
        participants: 5,
        by: 'i_mihai',
        byName: 'Mihai Dumitru',
        at: at(D, 8, 15),
      },
    }),
    lesson(D, ['i_ioana', 'i_vlad'], 'c8', 9, 30, 180, 6),
    lesson(D, 'i_radu', 'c4', 11, 0, 120, 1),
    lesson(D, 'i_vlad', 'c7', 14, 0, 120, 2),
    lesson(D, 'i_ioana', 'c1', 14, 30, 60, 1, { status: 'pending' }),
    // The next days, for the instructor's schedule.
    lesson(addDays(D, 1), 'i_andrei', 'c4', 9, 0, 120, 1),
    lesson(addDays(D, 1), 'i_andrei', 'c10', 12, 0, 180, 4),
    lesson(addDays(D, 2), 'i_andrei', 'c3', 10, 0, 120, 2),
    lesson(addDays(D, 3), 'i_andrei', 'c6', 13, 0, 120, 1, { discipline: 'snowboard' }),
  ];
  // Earlier this month and season, for earnings.
  const pool = ['i_andrei', 'i_elena', 'i_mihai', 'i_ioana', 'i_radu', 'i_vlad'];
  for (let back = 1; back <= 12; back++) {
    const date = addDays(D, -back);
    pool.forEach((ins, k) => {
      if ((back + k) % 3 === 0) return;
      const n = ((back + k) % 4) + 1;
      L.push(
        lesson(
          date,
          ins,
          clients[(back * 3 + k) % clients.length].id,
          9 + ((k * 2) % 6),
          0,
          120,
          n,
        ),
      );
    });
  }
  for (const l of L) await db.collection('lessons').add(l);
  console.log(
    `Seeded ${staff.length + instructors.length} users, ${clients.length} clients, ${L.length} lessons for ${D}`,
  );
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);

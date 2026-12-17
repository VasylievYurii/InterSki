/**
 * One-way copy of confirmed lessons into the school's Google Sheet
 * "Rezervări instructori Interski", which the owner keeps as a backup while the app earns trust.
 *
 * The sheet has one tab per day named "DD.MM"; column A lists instructors, row 1 lists hours
 * ("09:00", "10:00", …). A confirmed lesson becomes a cell in its instructor's row at its start
 * hour, e.g. "Eugen, 2 pers, 2h, +40 712 345 678"; a lesson of several hours merges the cells it
 * covers when they are free. Every instructor of a group lesson gets the cell in their own row.
 * Moving a lesson clears the old cell and fills the new one; cancelling or deleting it clears it.
 *
 * Only the app writes here: edits made by hand in the sheet never reach the app. Text typed
 * by hand is never overwritten: a lesson whose cell is taken is added on a new line below it,
 * and clearing removes only the app's own line. What the app wrote is kept in sheetSync/{lessonId}
 * (no client access: firestore.rules has no match for it).
 *
 * Instructor rows are found by users/{uid}.sheetName (set in Team), else by first name, last name
 * or full name, ignoring case and diacritics. A missing day tab is made by copying the latest day
 * tab and emptying its cells.
 *
 * Setup: Google Sheets API enabled in the Cloud project, and the sheet shared as Editor with the
 * functions' service account (PROJECT_NUMBER-compute@developer.gserviceaccount.com).
 */
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentUpdated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { GoogleAuth } from 'google-auth-library';

import { lessonName } from './lesson-name';

// TEST COPY. The real sheet: 1FkCNNO77n64mwG87BCRjnMu1XC0oD97OE78_NWQKoD4
const SPREADSHEET_ID = '15GDVlM-p4ZW1Q6V2SnPhl5JLmZ0MEmBApglTXgDy9Nc';
const API = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}`;
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/spreadsheets'] });

type Lesson = {
  date: string;
  startMin: number;
  durationMin: number;
  instructorId: string | null;
  instructorIds?: string[];
  clientName: string;
  clientPhone?: string;
  clientLevel?: 'first' | 'beginner' | 'intermediate' | 'advanced' | null;
  clientAge?: 'child' | 'adult' | null;
  /** The client booked for someone else: who comes (src/lib/types.ts). */
  guest?: { name: string; level: Lesson['clientLevel']; ageGroup: Lesson['clientAge'] } | null;
  participants: number;
  status: 'pending' | 'confirmed' | 'cancelled';
};

type User = { firstName?: string; lastName?: string; sheetName?: string };

/** One cell the lesson should have: who, which tab, which time. */
type Want = {
  sheet: string;
  instructorId: string;
  names: string[];
  startMin: number;
  endMin: number;
  text: string;
};

/** One cell the app wrote. Indexes are 0-based, colEnd exclusive. */
type Piece = {
  sheet: string;
  row: number;
  col: number;
  colEnd: number;
  text: string;
  merged: boolean;
};

type Range = {
  sheetId?: number;
  startRowIndex?: number;
  endRowIndex?: number;
  startColumnIndex?: number;
  endColumnIndex?: number;
};
type SheetMeta = {
  properties: {
    sheetId: number;
    title: string;
    index: number;
    gridProperties?: { rowCount?: number; columnCount?: number };
  };
  merges?: Range[];
};

/** A tab in memory: its values and merges, updated as requests are planned. */
type Tab = { id: number; values: string[][]; merges: Range[] };

class Sheets {
  requests: object[] = [];
  private meta: SheetMeta[] = [];
  private tabs = new Map<string, Tab>();

  private async call<T>(url: string, method: 'GET' | 'POST' = 'GET', data?: unknown) {
    const client = await auth.getClient();
    const res = await client.request<T>({ url: API + url, method, data });
    return res.data;
  }

  /** Loads the tab list, then the values of the tabs named (and of the latest day tab). */
  async load(titles: string[]) {
    const meta = await this.call<{ sheets: SheetMeta[] }>(
      '?fields=sheets(properties(sheetId,title,index,gridProperties),merges)',
    );
    this.meta = meta.sheets;
    const template = this.latestDayTab();
    const wanted = [
      ...new Set([...titles, ...(template ? [template.properties.title] : [])]),
    ].filter((t) => this.byTitle(t));
    if (!wanted.length) return;
    const qs = wanted.map((t) => `ranges=${encodeURIComponent(`'${t}'!A1:Z300`)}`).join('&');
    const got = await this.call<{ valueRanges: { values?: string[][] }[] }>(
      `/values:batchGet?${qs}`,
    );
    wanted.forEach((t, i) => {
      const s = this.byTitle(t)!;
      this.tabs.set(t, {
        id: s.properties.sheetId,
        values: (got.valueRanges[i]?.values ?? []).map((r) => r.map((v) => String(v ?? ''))),
        merges: s.merges ?? [],
      });
    });
  }

  private byTitle = (t: string) => this.meta.find((s) => s.properties.title === t);

  private latestDayTab() {
    return this.meta
      .filter((s) => dayKey(s.properties.title) !== null)
      .sort((a, b) => dayKey(b.properties.title)! - dayKey(a.properties.title)!)[0];
  }

  /** The tab, made from the latest day tab with its cells emptied when it doesn't exist yet. */
  tab(title: string, create: boolean): Tab | null {
    const have = this.tabs.get(title);
    if (have || !create) return have ?? null;
    const template = this.latestDayTab();
    const key = dayKey(title);
    if (!template || key === null) return null;
    const source = this.tabs.get(template.properties.title)!;
    const id = Math.floor(Math.random() * 2_000_000_000) + 1;
    // Right before the first later day, else after the last day.
    const days = this.meta.filter((s) => dayKey(s.properties.title) !== null);
    const later = days
      .filter((s) => dayKey(s.properties.title)! > key)
      .sort((a, b) => a.properties.index - b.properties.index)[0];
    const index = later
      ? later.properties.index
      : Math.max(...days.map((s) => s.properties.index)) + 1;
    const rows = template.properties.gridProperties?.rowCount ?? 100;
    const cols = template.properties.gridProperties?.columnCount ?? 26;
    const body = {
      sheetId: id,
      startRowIndex: 1,
      endRowIndex: rows,
      startColumnIndex: 1,
      endColumnIndex: cols,
    };
    this.requests.push(
      {
        duplicateSheet: {
          sourceSheetId: template.properties.sheetId,
          insertSheetIndex: index,
          newSheetId: id,
          newSheetName: title,
        },
      },
      { unmergeCells: { range: body } },
      { updateCells: { range: body, fields: 'userEnteredValue' } },
    );
    // Keep row 1 (hours) and column A (names), empty the rest.
    const tab: Tab = {
      id,
      values: source.values.map((r, i) => (i === 0 ? [...r] : r.map((v, j) => (j === 0 ? v : '')))),
      merges: [],
    };
    this.meta.push({
      properties: {
        sheetId: id,
        title,
        index,
        gridProperties: { rowCount: rows, columnCount: cols },
      },
    });
    this.tabs.set(title, tab);
    return tab;
  }

  async flush() {
    if (!this.requests.length) return;
    await this.call('/:batchUpdate', 'POST', { requests: this.requests });
  }
}

// ---- helpers ----

const pad = (n: number) => String(n).padStart(2, '0');
const time = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

/** "2026-12-15" → "15.12". */
const tabTitle = (date: string) => date.split('-').slice(1).reverse().join('.');

/** Sort key of a "DD.MM" tab within a season that runs from autumn into spring; null if not a day. */
function dayKey(title: string) {
  const m = /^(\d{1,2})\.(\d{1,2})$/.exec(title.trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  return (month >= 7 ? month : month + 12) * 100 + day;
}

const norm = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

const LEVEL: Record<string, string> = {
  first: 'prima dată',
  beginner: 'începător',
  intermediate: 'intermediar',
  advanced: 'avansat',
};

/** "Eugen, 2 pers, 2h, începător, +40 …", the way reception writes it by hand. */
function cellText(l: Lesson) {
  const hours = String(Math.round((l.durationMin / 60) * 100) / 100).replace('.', ',');
  const parts = [lessonName(l) || 'client', `${l.participants} pers`, `${hours}h`];
  if (l.startMin % 60 || l.durationMin % 60) {
    parts.push(`${time(l.startMin)}–${time(l.startMin + l.durationMin)}`);
  }
  const level = l.guest ? l.guest.level : l.clientLevel;
  if (level && LEVEL[level]) parts.push(LEVEL[level]);
  if ((l.guest ? l.guest.ageGroup : l.clientAge) === 'child') parts.push(l.participants > 1 ? 'copii' : 'copil');
  if (l.clientPhone) parts.push(l.clientPhone);
  return parts.join(', ');
}

const teachers = (l: Lesson) =>
  l.instructorIds?.length ? l.instructorIds : l.instructorId ? [l.instructorId] : [];

/** Hour columns of a tab: [column index, minutes]. */
function hourColumns(tab: Tab) {
  const out: [number, number][] = [];
  (tab.values[0] ?? []).forEach((v, c) => {
    const m = /^(\d{1,2})[:.](\d{2})$/.exec(v.trim());
    if (c > 0 && m) out.push([c, Number(m[1]) * 60 + Number(m[2])]);
  });
  return out;
}

function findRow(tab: Tab, names: string[]) {
  for (const n of names.map(norm).filter(Boolean)) {
    const r = tab.values.findIndex((row, i) => i > 0 && norm(row[0] ?? '') === n);
    if (r > 0) return r;
  }
  return -1;
}

const cell = (tab: Tab, r: number, c: number) => tab.values[r]?.[c] ?? '';

function setCell(sheets: Sheets, tab: Tab, r: number, c: number, text: string) {
  while (tab.values.length <= r) tab.values.push([]);
  const row = tab.values[r];
  while (row.length <= c) row.push('');
  row[c] = text;
  sheets.requests.push({
    updateCells: {
      range: {
        sheetId: tab.id,
        startRowIndex: r,
        endRowIndex: r + 1,
        startColumnIndex: c,
        endColumnIndex: c + 1,
      },
      rows: [{ values: [text ? { userEnteredValue: { stringValue: text } } : {}] }],
      fields: 'userEnteredValue',
    },
  });
}

const mergeAt = (tab: Tab, r: number, c: number) =>
  tab.merges.find(
    (m) =>
      (m.startRowIndex ?? 0) <= r &&
      r < (m.endRowIndex ?? 0) &&
      (m.startColumnIndex ?? 0) <= c &&
      c < (m.endColumnIndex ?? 0),
  );

/** Puts the text in, beside what is already there; returns what was written. */
function write(sheets: Sheets, tab: Tab, w: Want): Piece | null {
  const row = findRow(tab, w.names);
  if (row < 0) {
    logger.warn('sheetSync: no row for instructor', {
      sheet: w.sheet,
      instructorId: w.instructorId,
      names: w.names,
    });
    return null;
  }
  const hours = hourColumns(tab);
  if (!hours.length) {
    logger.warn('sheetSync: no hour columns', { sheet: w.sheet });
    return null;
  }
  // Columns the lesson covers; outside the grid it goes to the nearest one, with exact times.
  const covered = hours.filter(([, t], i) => {
    const next = hours[i + 1]?.[1] ?? t + 60;
    return t < w.endMin && next > w.startMin;
  });
  let text = w.text;
  let cols = covered.map(([c]) => c);
  if (!cols.length) {
    cols = [w.endMin <= hours[0][1] ? hours[0][0] : hours[hours.length - 1][0]];
    const range = `${time(w.startMin)}–${time(w.endMin)}`;
    if (!text.includes(range)) text += `, ${range}`;
  }
  let col = cols[0];
  const colEnd = cols[cols.length - 1] + 1;

  // A retry after a half-done run: the text is already there.
  const existingMerge = mergeAt(tab, row, col);
  if (existingMerge) col = existingMerge.startColumnIndex ?? col;
  const current = cell(tab, row, col);
  if (current.split('\n').includes(text)) {
    return { sheet: w.sheet, row, col, colEnd, text, merged: !!existingMerge && colEnd - col > 1 };
  }

  const free =
    colEnd - col > 1 &&
    !existingMerge &&
    cols.every((c) => !cell(tab, row, c).trim() && !mergeAt(tab, row, c));
  if (free) {
    setCell(sheets, tab, row, col, text);
    const range = {
      sheetId: tab.id,
      startRowIndex: row,
      endRowIndex: row + 1,
      startColumnIndex: col,
      endColumnIndex: colEnd,
    };
    sheets.requests.push({ mergeCells: { range, mergeType: 'MERGE_ALL' } });
    tab.merges.push(range);
    return { sheet: w.sheet, row, col, colEnd, text, merged: true };
  }
  if (current.trim())
    logger.info('sheetSync: cell taken, adding a line', { sheet: w.sheet, row, col });
  setCell(sheets, tab, row, col, current.trim() ? `${current}\n${text}` : text);
  return { sheet: w.sheet, row, col, colEnd, text, merged: false };
}

/** Takes the app's own line out of the cell; a cell edited by hand is left alone. */
function clear(sheets: Sheets, p: Piece) {
  const tab = sheets.tab(p.sheet, false);
  if (!tab) return;
  const has = (r: number, c: number) => cell(tab, r, c).split('\n').includes(p.text);
  let at: [number, number] | null = has(p.row, p.col) ? [p.row, p.col] : null;
  // Rows may have moved since: look for the text anywhere on the tab.
  for (let r = 0; !at && r < tab.values.length; r++) {
    const c = tab.values[r].findIndex((_, j) => has(r, j));
    if (c >= 0) at = [r, c];
  }
  if (!at) {
    logger.info('sheetSync: cell changed by hand, left as is', {
      sheet: p.sheet,
      row: p.row,
      col: p.col,
    });
    return;
  }
  const [r, c] = at;
  const lines = cell(tab, r, c).split('\n');
  lines.splice(lines.indexOf(p.text), 1);
  const rest = lines.join('\n').trim();
  setCell(sheets, tab, r, c, rest);
  const m = mergeAt(tab, r, c);
  if (!rest && p.merged && m) {
    sheets.requests.push({ unmergeCells: { range: m } });
    tab.merges = tab.merges.filter((x) => x !== m);
  }
}

// ---- the triggers ----

const sig = (wants: Want[]) => JSON.stringify(wants);

/**
 * Compares what the lesson should show now with what was written last time, so it works the
 * same whatever order events arrive in and when retried. A cell that couldn't be placed (no
 * row for the instructor yet) leaves the lesson out of step, so the next run tries again.
 */
async function reconcile(id: string) {
  const db = getFirestore();
  const [lessonSnap, syncSnap] = await Promise.all([
    db.collection('lessons').doc(id).get(),
    db.collection('sheetSync').doc(id).get(),
  ]);
  const lesson = lessonSnap.data() as Lesson | undefined;
  const done = (syncSnap.data() ?? { sig: '[]', pieces: [] }) as { sig: string; pieces: Piece[] };

  const wants: Want[] = [];
  if (lesson?.status === 'confirmed') {
    const ids = teachers(lesson);
    const users = await Promise.all(ids.map((u) => db.collection('users').doc(u).get()));
    users.forEach((snap, i) => {
      const u = (snap.data() ?? {}) as User;
      const full = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
      wants.push({
        sheet: tabTitle(lesson.date),
        instructorId: ids[i],
        names: [u.sheetName ?? '', u.firstName ?? '', u.lastName ?? '', full],
        startMin: lesson.startMin,
        endMin: lesson.startMin + lesson.durationMin,
        text: cellText(lesson),
      });
    });
  }
  if (sig(wants) === done.sig) return;

  const sheets = new Sheets();
  try {
    await sheets.load([
      ...new Set([...done.pieces.map((p) => p.sheet), ...wants.map((w) => w.sheet)]),
    ]);
    done.pieces.forEach((p) => clear(sheets, p));
    const pieces: Piece[] = [];
    const placed: Want[] = [];
    for (const w of wants) {
      const tab = sheets.tab(w.sheet, true);
      const p = tab ? write(sheets, tab, w) : null;
      if (p) {
        pieces.push(p);
        placed.push(w);
      }
    }
    await sheets.flush();
    const ref = db.collection('sheetSync').doc(id);
    await (lesson ? ref.set({ sig: sig(placed), pieces, at: new Date() }) : ref.delete());
  } catch (e) {
    const status =
      (e as { status?: number; response?: { status?: number } }).status ??
      (e as { response?: { status?: number } }).response?.status;
    // No access, no such sheet or a bad request: retrying won't help, so log and stop.
    if (status && status >= 400 && status < 500 && status !== 429) {
      logger.error('sheetSync: Google Sheets refused', {
        lessonId: id,
        status,
        error: String(e),
      });
      return;
    }
    throw e; // rate limit, network or server error: Firebase retries the event
  }
}

/** One instance at a time, so no two runs edit the same cell at once. */
export const syncSheet = onDocumentWritten(
  { document: 'lessons/{lessonId}', retry: true, maxInstances: 1, concurrency: 1 },
  (event) => reconcile(event.params.lessonId),
);

/**
 * An instructor's name or sheet name changed: their lessons from today on may now belong to
 * another row (or finally find one), so they are placed again.
 */
export const syncSheetForInstructor = onDocumentUpdated(
  { document: 'users/{uid}', retry: true, maxInstances: 1, concurrency: 1 },
  async (event) => {
    const before = (event.data?.before.data() ?? {}) as User;
    const after = (event.data?.after.data() ?? {}) as User;
    const keys = ['sheetName', 'firstName', 'lastName'] as const;
    if (keys.every((k) => (before[k] ?? '') === (after[k] ?? ''))) return;

    const uid = event.params.uid;
    const lessons = getFirestore().collection('lessons');
    // Bucharest date: the school's day, whatever zone the function runs in.
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' });
    const [many, lead] = await Promise.all([
      lessons.where('instructorIds', 'array-contains', uid).get(),
      lessons.where('instructorId', '==', uid).get(),
    ]);
    const ids = new Set(
      [...many.docs, ...lead.docs].filter((d) => (d.get('date') ?? '') >= today).map((d) => d.id),
    );
    for (const id of ids) await reconcile(id);
  },
);

/** For local tests only. */
export const __test = { Sheets, write, clear, cellText, tabTitle, dayKey };

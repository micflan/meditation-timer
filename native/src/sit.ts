// The timing rules for a sit: no React, no phone APIs, so it can be tested
// on its own (see test/sit.test.ts). Ported from the web app's index.html.

export const PRESETS = [15, 20, 30, 40, 45, 50, 60]; // minutes shown as buttons
export const WARMS: [number, string][] = [
  [0, 'Off'], [15, '15s'], [30, '30s'], [60, '1m'], [120, '2m'], [180, '3m'], [300, '5m'],
];

export type PatternKey = 'custom' | 'metta' | 'breath';
export type SplitKey = 'equal' | 'long';

// Bell patterns. A preset splits the sit into stages in these proportions.
export const PATTERNS: Record<PatternKey, { name: string; parts?: number[]; stages?: string[] }> = {
  custom: { name: 'Your own bells' },
  metta: {
    name: 'Metta Bhavana', parts: [1, 1, 1, 1, 1],
    stages: ['Yourself', 'A good friend', 'A neutral person', 'A difficult person', 'All beings'],
  },
  breath: {
    name: 'Mindfulness of Breathing', // parts come from BREATH_SPLITS
    stages: ['Counting after each out-breath', 'Counting before each in-breath',
      'Following the whole breath', 'The breath at the nostrils'],
  },
};

// Mindfulness of Breathing: equal stages, or the last two twice as long.
export const BREATH_SPLITS: Record<SplitKey, { name: string; parts: number[] }> = {
  equal: { name: 'Equal', parts: [1, 1, 1, 1] },
  long: { name: 'Longer last two', parts: [1, 1, 2, 2] },
};

export type Settings = {
  minutes: number;      // chosen length
  midBell: boolean;     // ring a bell halfway? (own bells only)
  warm: number;         // seconds of settling time before the first bell
  pattern: PatternKey;
  breathSplit: SplitKey;
  marks: number[];      // extra bells: minutes into the sit
};

export const DEFAULTS: Settings = {
  minutes: 45, midBell: true, warm: 0, pattern: 'custom', breathSplit: 'equal', marks: [],
};

// Accept settings from storage or a backup, keeping only sensible values.
export function cleanSettings(saved: any): Settings {
  const s = { ...DEFAULTS };
  if (!saved || typeof saved !== 'object') return s;
  if (Number.isFinite(saved.minutes) && saved.minutes >= 1 && saved.minutes <= 180) s.minutes = Math.round(saved.minutes);
  if (typeof saved.midBell === 'boolean') s.midBell = saved.midBell;
  if (Array.isArray(saved.marks)) s.marks = saved.marks.map(Number).filter((m: number) => m >= 1 && m <= 179);
  if (WARMS.some(([w]) => w === saved.warm)) s.warm = saved.warm;
  if (saved.pattern in PATTERNS) s.pattern = saved.pattern;
  if (saved.breathSplit in BREATH_SPLITS) s.breathSplit = saved.breathSplit;
  return s;
}

// Stage lengths in ms for a preset pattern, in exact proportion (not rounded
// to the minute). e.g. Breathing, longer last two, 45 min -> 7:30, 7:30, 15:00, 15:00.
export function stageLengths(s: Settings, pattern: PatternKey = s.pattern): number[] | null {
  const parts = pattern === 'breath' ? BREATH_SPLITS[s.breathSplit].parts : PATTERNS[pattern].parts;
  if (!parts) return null;
  const sum = parts.reduce((a, b) => a + b, 0);
  return parts.map(p => Math.round(s.minutes * 60000 * p / sum));
}

// All the bells between the first and the last, as ms after the sit starts.
// Bells at or past the end are skipped (the end has its own three bells),
// and a mark that falls exactly at halfway only rings once.
export function bellTimes(s: Settings): number[] {
  const total = s.minutes * 60000;
  if (s.pattern !== 'custom') {
    let at = 0; // a bell at the start of each stage after the first
    return stageLengths(s)!.slice(0, -1).map(ms => (at += ms));
  }
  const times = s.marks.map(m => m * 60000);
  if (s.midBell) times.push(total / 2);
  return [...new Set(times)].filter(t => t > 0 && t < total).sort((a, b) => a - b);
}

// Which stage we're in (1, 2, ...): one more than the bells already passed.
export function stageAt(s: Settings, elapsed: number): number {
  return bellTimes(s).filter(t => elapsed >= t).length + 1;
}

export function stageName(s: Settings, elapsed: number): string {
  const stages = PATTERNS[s.pattern].stages;
  return stages ? stages[stageAt(s, elapsed) - 1] ?? '' : '';
}

// "Stage 2 of 5" for preset patterns, otherwise just "Sitting".
export function stageLabel(s: Settings, elapsed: number): string {
  if (s.pattern === 'custom') return 'Sitting';
  return 'Stage ' + stageAt(s, elapsed) + ' of ' + stageLengths(s)!.length;
}

export function fmt(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

// "5 × 9:00" when every stage is the same, else "7:30 · 7:30 · 15:00 · 15:00".
export function stageSummary(lens: number[]): string {
  return lens.every(l => l === lens[0]) ? lens.length + ' × ' + fmt(lens[0]) : lens.map(fmt).join(' · ');
}

// Summary for "Your own bells", e.g. "Halfway, 5, 25 min".
export function ownSummary(s: Settings): string {
  const parts: string[] = [];
  if (s.midBell) parts.push('Halfway');
  if (s.marks.length) parts.push(s.marks.join(', ') + ' min');
  return parts.join(', ') || 'Start and end';
}

/* ---------------------------------------------------------------
   The sound queue
   A whole sit is one queue of sound files that the phone plays by
   itself, so the bells keep time with the screen locked even while
   the app's own code is paused:

     [warm-up silence] bell, silence, bell, silence, ..., three end bells

   Silence is made from a few files whose lengths are powers of two
   (1/16 s up to 256 s), so any gap is a handful of them and the files
   are made once and reused.
   --------------------------------------------------------------- */
export const BELL_MS = 9000;          // one bell, struck and faded
export const END_MS = 17000;          // three bells, four seconds apart
export const CHUNK_UNIT_MS = 62.5;    // shortest silence: 1/16 s
export const CHUNKS_MS = Array.from({ length: 13 }, (_, i) => 256000 / 2 ** i); // 256 s ... 1/16 s

export type Item = { kind: 'bell' } | { kind: 'end' } | { kind: 'silence'; ms: number };
export type Queue = {
  items: Item[];
  starts: number[];   // when each item starts, in ms from pressing Begin
  sitStart: number;   // when the sit proper starts (after the warm-up)
  endIndex: number;   // index of the three end bells: reaching it completes the sit
};

export function itemMs(item: Item): number {
  return item.kind === 'bell' ? BELL_MS : item.kind === 'end' ? END_MS : item.ms;
}

// Split a gap into silence files, largest first.
export function silences(ms: number): Item[] {
  let units = Math.round(ms / CHUNK_UNIT_MS);
  const out: Item[] = [];
  for (const chunk of CHUNKS_MS) {
    const n = chunk / CHUNK_UNIT_MS;
    while (units >= n) { out.push({ kind: 'silence', ms: chunk }); units -= n; }
  }
  return out;
}

export function buildQueue(s: Settings): Queue {
  const items: Item[] = [];
  const starts: number[] = [];
  let pos = 0;
  const push = (item: Item) => { items.push(item); starts.push(pos); pos += itemMs(item); };
  const waitUntil = (at: number) => { if (at > pos) silences(at - pos).forEach(push); };

  waitUntil(s.warm * 1000);
  const sitStart = pos;
  push({ kind: 'bell' });                                   // the first bell
  for (const t of bellTimes(s)) { waitUntil(sitStart + t); push({ kind: 'bell' }); }
  waitUntil(sitStart + s.minutes * 60000);
  const endIndex = items.length;
  push({ kind: 'end' });
  return { items, starts, sitStart, endIndex };
}

// Where the sit is, from the player's place in the queue.
export function positionOf(q: Queue, index: number, seconds: number): number {
  if (index < 0) return 0;
  if (index >= q.items.length) return q.starts[q.endIndex];
  return q.starts[index] + Math.min(seconds * 1000, itemMs(q.items[index]));
}

/* ---------------------------------------------------------------
   The log
   --------------------------------------------------------------- */
export type Sit = { start: number; planned: number; minutes: number };

export function cleanSits(list: any): Sit[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter(x => x && Number.isFinite(x.start) && Number.isFinite(x.minutes) && Number.isFinite(x.planned))
    .map(x => ({ start: x.start, planned: x.planned, minutes: x.minutes }));
}

export function dayKey(ms: number): string { // local date, e.g. "2026-12-17"
  const d = new Date(ms);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function stats(sits: Sit[], now = Date.now()) {
  const recent = sits.filter(s => s.start >= now - 7 * 864e5);
  // Streak: count back day by day from today (or yesterday, if not yet sat today).
  const days = new Set(sits.map(s => dayKey(s.start)));
  const d = new Date(now);
  let streak = 0;
  if (!days.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d.getTime()))) { streak++; d.setDate(d.getDate() - 1); }
  return { week: recent.reduce((n, s) => n + s.minutes, 0), count: recent.length, streak };
}

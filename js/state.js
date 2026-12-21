// The settings, the timer's state, and the bells they add up to.
// Nothing here touches the page.
import {KEYS, readJSON, writeJSON} from './storage.js';

export const PRESETS = [10, 15, 20, 30, 40, 45, 60]; // minutes shown as buttons
export const WARMS = [
  [0, 'Off'],
  [15, '15s'],
  [30, '30s'],
  [60, '1m'],
  [120, '2m'],
  [180, '3m'],
  [300, '5m']
]; // [seconds, label]

// Bell patterns, listed in this order. A preset splits the sit into stages
// in these proportions: Metta Bhavana is five equal stages; Mindfulness of
// Breathing is four, split as chosen in BREATH_SPLITS.
export const PATTERNS = {
  breath: {
    name: 'Mindfulness of Breathing',
    parts: null, // from BREATH_SPLITS below
    stages: [
      'Counting after each out-breath',
      'Counting before each in-breath',
      'Following the whole breath',
      'The breath at the nostrils'
    ]
  },
  metta: {
    name: 'Metta Bhavana',
    parts: [1, 1, 1, 1, 1],
    stages: ['Yourself', 'A good friend', 'A neutral person', 'A difficult person', 'All beings']
  },
  custom: {name: 'Your own bells'}
};

// Mindfulness of Breathing can use equal stages (the usual way) or make the
// last two stages twice as long.
export const BREATH_SPLITS = {
  equal: {name: 'Equal', parts: [1, 1, 1, 1]},
  long: {name: 'Longer last two', parts: [1, 1, 2, 2]}
};

// Everything the timer needs to know lives in this one object.
export const state = {
  // Settings (saved between visits)
  minutes: 45, // chosen length
  midBell: false, // ring a bell halfway? (own bells only)
  marks: [], // extra bells: minutes into the sit, e.g. [10, 25] (own bells only)
  warm: 60, // seconds of settling time before the first bell
  pattern: 'breath', // breath | metta | custom
  breathSplit: 'equal', // equal | long (Mindfulness of Breathing only)

  // The sit under way
  status: 'idle', // idle | running | paused | done
  phase: 'sit', // warm (settling in) | sit
  startAt: 0, // when the sit began (ms since 1970)
  endAt: 0, // when it will end (or warm-up ends), while running
  left: 0, // ms remaining, while paused
  rung: new Set() // bell times (ms into the sit) already rung this sit
};

// A sit is under way (running or paused).
export const isBusy = () => state.status === 'running' || state.status === 'paused';

export const totalMs = () => state.minutes * 60000;

/* ---------- Saving the settings ----------
   A backup file carries them too (see backup.js), so they're read back
   through the same checks. */

export function settingsNow() {
  const {minutes, midBell, marks, warm, pattern, breathSplit} = state;
  return {minutes, midBell, marks, warm, pattern, breathSplit};
}

export function saveSettings() {
  writeJSON(KEYS.settings, settingsNow());
}

// Take whatever is valid from saved settings; ignore the rest.
export function applySettings(saved) {
  if (!saved || typeof saved !== 'object') return;
  if (Number.isFinite(saved.minutes) && saved.minutes >= 1 && saved.minutes <= 180) state.minutes = saved.minutes;
  if (typeof saved.midBell === 'boolean') state.midBell = saved.midBell;
  if (Array.isArray(saved.marks)) state.marks = saved.marks.map(Number).filter(m => m >= 1 && m <= 179);
  if (WARMS.some(([w]) => w === saved.warm)) state.warm = saved.warm;
  if (PATTERNS[saved.pattern]) state.pattern = saved.pattern;
  if (BREATH_SPLITS[saved.breathSplit]) state.breathSplit = saved.breathSplit;
  else if (saved.minutes) state.breathSplit = 'long'; // set up before this option existed: keep 1:1:2:2
}

export function loadSettings() {
  applySettings(readJSON(KEYS.settings, {}));
}

/* ---------- Stages and bells ---------- */

// Stage lengths in milliseconds for a preset pattern, in exact proportion
// (not rounded to the minute). e.g. Breathing, 45 min -> 7:30, 7:30, 15:00, 15:00.
// Null for "Your own bells", which has no stages.
export function stageLengths(pattern = state.pattern) {
  const parts = pattern === 'breath' ? BREATH_SPLITS[state.breathSplit].parts : PATTERNS[pattern].parts;
  if (!parts) return null;
  const sum = parts.reduce((a, b) => a + b, 0);
  return parts.map(p => Math.round((totalMs() * p) / sum));
}

// All the bells between the first and the last, as milliseconds after the
// start. Bells at or past the end are skipped (the end has its own three
// bells), and a mark that falls exactly at halfway only rings once.
export function bellTimes() {
  const total = totalMs();
  if (state.pattern !== 'custom') {
    // A bell at the start of each stage after the first.
    let at = 0;
    return stageLengths()
      .slice(0, -1)
      .map(ms => (at += ms));
  }
  const times = state.marks.map(m => m * 60000);
  if (state.midBell) times.push(total / 2);
  return [...new Set(times)].filter(t => t > 0 && t < total).sort((a, b) => a - b);
}

// Which stage we're in (1, 2, ...): one more than the stage bells already passed.
export function stageAt(elapsed) {
  return bellTimes().filter(t => elapsed >= t).length + 1;
}

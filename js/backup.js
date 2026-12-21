// Your data, below the settings: export a backup file, and import one (or Insight
// Timer's session export).
import {$, plural, dayKey} from './util.js';
import {KEYS, readFlag, writeFlag} from './storage.js';
import {showStatsOptions} from './options.js';
import {settingsNow, applySettings, saveSettings} from './state.js';
import {allSits, addSits} from './log.js';
import {render} from './render.js';
import {VERSION} from './version.js';

export function setupBackup() {
  $('export').addEventListener('click', exportBackup);
  $('import').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = ''; // so choosing the same file again still counts
    if (file) importFile(await file.text());
  });
}

// The line under Export and Import that says what an import did.
const note = text => ($('ioNote').textContent = text);

/* ---------- Export ----------
   Everything the app keeps on this device, as one file (the iPhone offers
   to save or share it). Older backups were the log alone, a plain list of
   sits; Import reads both. */

function exportBackup() {
  const backup = {
    app: 'Just a timer',
    backup: 2, // the file's layout
    version: VERSION,
    exported: new Date().toISOString(),
    settings: settingsNow(),
    installDismissed: readFlag(KEYS.installDismissed),
    statsHidden: readFlag(KEYS.statsHidden),
    statsUnrecorded: readFlag(KEYS.statsUnrecorded),
    sits: allSits()
  };
  const blob = new Blob([JSON.stringify(backup, null, 1)], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'just-a-timer-' + dayKey(Date.now()) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- Import ----------
   Sits are added to the log (sits already there are kept, so importing twice
   adds nothing new); a backup's settings replace the ones here. */

function importFile(text) {
  let read;
  try {
    read = /^[[{]/.test(text.trimStart()) ? readBackup(text) : readInsightTimer(text);
  } catch {
    return note('That file is not a backup from this timer or an Insight Timer export.');
  }
  const {sits, backup, short = 0, other = 0, from = ''} = read;

  if (backup) restoreSettings(backup);
  const added = addSits(sits);

  const skipped = [
    sits.length > added.length && `${sits.length - added.length} already in your log`,
    short && `${short} under a minute skipped`,
    other && `${other} other ${other === 1 ? 'activity' : 'activities'} (not Meditation) skipped`
  ].filter(Boolean);
  note(
    (backup ? 'Settings restored. ' : '') +
      `Added ${plural(added.length, 'sit')}${from}` +
      skipped.map(s => '; ' + s).join('') +
      '.'
  );
}

// A backup from this app: the whole thing (an object), or an older log-only
// backup (a list of sits).
function readBackup(text) {
  const data = JSON.parse(text);
  const backup = Array.isArray(data) ? null : data;
  if (backup && (backup.app !== 'Just a timer' || !Array.isArray(backup.sits))) throw new Error('not a backup');
  const sits = (backup ? backup.sits : data)
    .filter(s => Number.isFinite(s?.start) && Number.isFinite(s.minutes) && Number.isFinite(s.planned))
    .map(s => ({start: s.start, planned: s.planned, minutes: s.minutes}));
  return {sits, backup};
}

function restoreSettings(backup) {
  applySettings(backup.settings);
  saveSettings();
  render();
  if (typeof backup.installDismissed === 'boolean') writeFlag(KEYS.installDismissed, backup.installDismissed);
  if (typeof backup.statsHidden === 'boolean') writeFlag(KEYS.statsHidden, backup.statsHidden);
  if (typeof backup.statsUnrecorded === 'boolean') writeFlag(KEYS.statsUnrecorded, backup.statsUnrecorded);
  showStatsOptions();
}

// Insight Timer's session export (Settings › Features & Preferences ›
// Session › Export Log), a CSV file like:
//   Started At,Duration,Preset,Activity
//   12/09/2026 15:23:30,0:32:13,,Meditation
// Dates are month/day/year in local time; durations are h:m:s. Only
// Meditation sessions are kept (not Walking, Prayer and so on), and those
// under a minute are skipped, as the app doesn't log those either.
function readInsightTimer(text) {
  const lines = text.trim().split(/\r?\n/);
  const head = lines
    .shift()
    .split(',')
    .map(h => h.trim().toLowerCase());
  const at = head.indexOf('started at');
  const dur = head.indexOf('duration');
  const act = head.indexOf('activity');
  if (at < 0 || dur < 0) throw new Error('not an Insight Timer log');

  let short = 0;
  let other = 0;
  const sits = [];
  for (const line of lines) {
    const col = line.split(',');
    const d = /^(\d+)\/(\d+)\/(\d+) (\d+):(\d+):(\d+)$/.exec(col[at]?.trim() || '');
    const t = /^(\d+):(\d+):(\d+)$/.exec(col[dur]?.trim() || '');
    if (!d || !t) continue;
    if (act >= 0 && (col[act] || '').trim().toLowerCase() !== 'meditation') {
      other++;
      continue;
    }
    const [, month, day, year, hour, minute, second] = d.map(Number);
    const start = new Date(year, month - 1, day, hour, minute, second).getTime();
    const secs = t[1] * 3600 + t[2] * 60 + +t[3];
    if (secs < 60) {
      short++;
      continue;
    }
    const minutes = Math.round(secs / 60);
    sits.push({start, planned: minutes, minutes});
  }
  return {sits, short, other, from: ' from Insight Timer'};
}

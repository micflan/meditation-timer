// The log: every sit, saved on this device. Each sit is one record: when it
// started, the planned minutes, and the minutes actually sat. It never
// leaves the device, except in a backup the person exports.
//
// Also draws Your sits (figures, charts, the list) and the line of stats
// under the heading, and handles Clear log.
import {$, plural, hm, DAY, DAY_FMT, dayNum} from './util.js';
import {KEYS, readJSON, writeJSON, readFlag} from './storage.js';
import {renderWeeks, renderCalendar} from './charts.js';

let sits = []; // newest first, once rendered
let listShown = 20; // sits listed before "Show more"
let cleared = null; // sits just cleared, kept so Undo can bring them back

export const allSits = () => sits;

export function loadLog() {
  sits = readJSON(KEYS.sits, []);
  navigator.storage?.persist?.(); // ask the browser not to clear this when space runs low
}

function store() {
  if (!writeJSON(KEYS.sits, sits))
    $('note').textContent = 'That sit could not be saved: storage is full or unavailable.';
}

export function logSit(sit) {
  if (readFlag(KEYS.statsUnrecorded)) return; // Record stats is off
  cleared = null; // Undo for a cleared log isn't offered after a new sit
  sits.push(sit);
  store();
  renderLog();
}

function removeSit(sit) {
  sits = sits.filter(s => s !== sit);
  store();
  renderLog();
}

// Add sits from a backup or another app, skipping any already in the log
// (matched by start time). Returns the ones added.
export function addSits(list) {
  const have = new Set(sits.map(s => s.start));
  const added = list.filter(s => !have.has(s.start));
  sits.push(...added);
  store();
  renderLog();
  return added;
}

export function setupLog() {
  $('more').addEventListener('click', () => {
    listShown += 30;
    renderLog();
  });

  // Clear log: asks first, then offers Undo until Your sits closes or a new
  // sit is logged.
  $('clear').addEventListener('click', () => {
    $('clearN').textContent = plural(sits.length, 'sit');
    showClear(true);
    $('clearNo').focus();
  });
  $('clearNo').addEventListener('click', () => showClear());
  $('clearYes').addEventListener('click', () => {
    cleared = sits;
    sits = [];
    listShown = 20;
    store();
    renderLog();
    showClear();
  });
  $('clearUndo').addEventListener('click', () => {
    addSits(cleared); // keeps any sit logged since
    cleared = null;
    showClear();
  });
}

// Your sits is closing: Undo is no longer offered.
export function forgetCleared() {
  cleared = null;
  showClear();
}

// Which part of Clear log shows: the button, the question, or "Log cleared. Undo".
function showClear(ask = false) {
  $('clear').hidden = ask || !sits.length || !!cleared;
  $('clearAsk').hidden = !ask;
  $('clearDone').hidden = !cleared;
}

/* ---------- Drawing ---------- */

export function renderLog() {
  sits.sort((a, b) => b.start - a.start);
  const now = Date.now();
  const recent = sits.filter(s => s.start >= now - 7 * DAY);
  const weekMin = sum(recent);
  const {streak, best, days} = streaks(now);

  // At a glance, under the heading: "42 mins · 5 sits in 7 days · 3 day streak"
  const fig = (n, one, many) => `<b>${n}</b> ${n === 1 ? one : many}`;
  $('glanceText').innerHTML = [
    fig(weekMin, 'min', 'mins'),
    fig(recent.length, 'sit', 'sits') + ' in 7 days',
    fig(streak, 'day streak', 'day streak')
  ].join(' · ');

  // Your sits: tiles, all time first, then streaks and the last 7 days
  const total = sum(sits);
  const longest = sits.reduce((n, s) => Math.max(n, s.minutes), 0);
  const tiles = [
    [hm(total), 'total time'],
    [sits.length, 'sits'],
    [sits.length ? hm(Math.round(total / sits.length)) : '–', 'average sit'],
    [sits.length ? hm(longest) : '–', 'longest sit'],
    [streak, 'day streak'],
    [best, 'longest streak'],
    [hm(weekMin), 'in the last 7 days'],
    [days, days === 1 ? 'day sat' : 'days sat']
  ];
  $('tiles').innerHTML = tiles // numbers and fixed text only
    .map(([n, label]) => `<div class="tile"><b>${n}</b><span class="dim">${label}</span></div>`)
    .join('');

  renderWeeks(sits);
  renderCalendar(sits);
  renderList();
  if ($('clearAsk').hidden) showClear();
}

const sum = list => list.reduce((n, s) => n + s.minutes, 0);

// The current streak (days in a row up to today, or up to yesterday if not
// yet sat today), the longest streak, and how many days have a sit.
function streaks(now) {
  const days = [...new Set(sits.map(s => dayNum(s.start)))].sort((a, b) => a - b);
  const daySet = new Set(days);
  let d = dayNum(now);
  let streak = 0;
  if (!daySet.has(d)) d--; // not yet sat today: count from yesterday
  while (daySet.has(d)) {
    streak++;
    d--;
  }
  let best = 0;
  let run = 0;
  days.forEach((n, i) => {
    run = i && n === days[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return {streak, best, days: days.length};
}

// Every sit, newest first, each with a Remove button.
function renderList() {
  $('list').replaceChildren(
    ...sits.slice(0, listShown).map(s => {
      const li = document.createElement('li');
      const when = document.createElement('span');
      when.textContent = new Date(s.start).toLocaleString(undefined, {...DAY_FMT, hour: '2-digit', minute: '2-digit'});
      const len = document.createElement('span');
      len.textContent = s.minutes === s.planned ? s.minutes + ' min' : s.minutes + ' of ' + s.planned + ' min';
      const del = document.createElement('button');
      del.textContent = 'Remove';
      del.className = 'quiet';
      del.onclick = () => removeSit(s);
      li.append(when, len, del);
      return li;
    })
  );
  $('more').hidden = sits.length <= listShown;
  $('note').textContent = sits.length ? '' : 'No sits yet. Your first one will appear here.';
}

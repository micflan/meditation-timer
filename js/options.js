// Options below the settings: the Stats and Your data sections that fold open
// and closed, Display mini-stats, Record stats, View stats, and Clear all data.
import {$, reducedMotion} from './util.js';
import {KEYS, clearOwnData, readFlag, writeFlag} from './storage.js';
import {openSits} from './views.js';

export function setupOptions() {
  showStatsOptions();
  $('showStats').addEventListener('change', e => {
    writeFlag(KEYS.statsHidden, !e.target.checked);
    showStatsOptions();
  });
  $('recordStats').addEventListener('change', e => {
    writeFlag(KEYS.statsUnrecorded, !e.target.checked);
    showStatsOptions();
  });
  $('viewStats').addEventListener('click', () => openSits($('viewStats')));

  setupFolds();

  setupClearAll();
}

// Stats and Your data: opening one closes the other, and each grows or
// shrinks into place. (Without this script the browser still keeps one
// open at a time, by their shared name, but without the animation.)
function setupFolds() {
  const folds = [...document.querySelectorAll('details.fold')];
  for (const fold of folds) {
    fold.removeAttribute('name'); // so the browser doesn't snap the other shut
    fold.querySelector('summary').addEventListener('click', e => {
      e.preventDefault();
      const opening = !fold.open || fold.classList.contains('closing');
      for (const other of folds) if (other !== fold && other.open) setFold(other, false);
      setFold(fold, opening);
    });
  }
}

function setFold(fold, open) {
  const body = fold.querySelector('.foldBody');
  const from = fold.open ? body.getBoundingClientRect().height : 0; // from where it is, if mid-way
  body.getAnimations().forEach(a => a.cancel());
  fold.classList.toggle('closing', !open);
  fold.open = true; // open while closing too, so it shows as it shrinks
  const to = open ? body.scrollHeight : 0;
  const anim = body.animate(
    [
      {height: from + 'px', opacity: from ? 1 : 0},
      {height: to + 'px', opacity: open ? 1 : 0}
    ],
    {duration: reducedMotion.matches ? 0 : 420, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)'}
  );
  body.style.overflow = 'hidden';
  anim.onfinish = () => {
    body.style.overflow = '';
    if (!open) {
      fold.open = false;
      fold.classList.remove('closing');
    }
  };
}

// Both are on unless turned off. With Display mini-stats off, the line under
// the name goes. With Record stats off, sits aren't logged at all (see
// logSit), View stats and Your sits say "(paused)", and Display mini-stats
// is off and greyed out (its own setting kept for when recording resumes).
export function showStatsOptions() {
  const record = !readFlag(KEYS.statsUnrecorded);
  const display = record && !readFlag(KEYS.statsHidden);
  $('glance').hidden = !display;
  $('showStats').checked = display;
  $('showStats').disabled = !record;
  $('showStatsRow').classList.toggle('disabled', !record);
  $('recordStats').checked = record;
  for (const el of document.querySelectorAll('.paused')) el.hidden = record; // by View stats and Your sits' title
}

/* ---------- Clear all data ----------
   Everything this site keeps in the browser, as if visiting for the first
   time. It asks for the word "delete" first; when running locally (for
   testing) the word is already filled in. */

function setupClearAll() {
  const word = $('clearSiteWord');
  $('clearSite').addEventListener('click', () => askToClear(true));
  $('clearSiteNo').addEventListener('click', () => askToClear(false));
  addEventListener('keydown', e => {
    if (e.key === 'Escape') askToClear(false);
  });
  word.addEventListener('input', () => {
    $('clearSiteYes').disabled = word.value.trim().toLowerCase() !== 'delete';
  });
  $('clearSiteYes').addEventListener('click', clearSiteData);
  window.visualViewport?.addEventListener('resize', fitAboveKeyboard);
  window.visualViewport?.addEventListener('scroll', fitAboveKeyboard);
}

function askToClear(on) {
  const ask = $('clearSiteAsk');
  if (on === ask.classList.contains('open')) return;
  ask.classList.toggle('open', on);
  ask.inert = !on;
  document.body.classList.toggle('asking', on);
  for (const el of document.querySelectorAll('header, main, footer')) el.inert = on;
  $('clearSiteWord').value = on && isLocal() ? 'delete' : '';
  $('clearSiteYes').disabled = !on || !isLocal();
  fitAboveKeyboard();
  (on ? $('clearSiteWord') : $('clearSite')).focus({preventScroll: true}); // on a phone, the keyboard comes up
}

// The part of the screen not covered by the keyboard.
function fitAboveKeyboard() {
  const ask = $('clearSiteAsk');
  if (!window.visualViewport) return;
  ask.style.setProperty('--vvTop', visualViewport.offsetTop + 'px');
  ask.style.setProperty('--vvHeight', visualViewport.height + 'px');
}

async function clearSiteData() {
  await clearOwnData();
  location.reload();
}

// This computer (localhost, 127.x, ::1, a .local name) or a private network
// address (10.x, 172.16–31.x, 192.168.x), as when testing on a phone.
function isLocal() {
  const host = location.hostname;
  return (
    host === 'localhost' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    /^(127|10)\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

// Options below the settings: Display mini-stats (and, while it's off,
// Record stats), View stats, and Clear all data.
import {$, reveal} from './util.js';
import {KEYS, readFlag, writeFlag} from './storage.js';
import {openSits} from './views.js';

export function setupOptions() {
  showStatsOptions(false);
  $('showStats').addEventListener('change', e => {
    writeFlag(KEYS.statsHidden, !e.target.checked);
    if (e.target.checked) writeFlag(KEYS.statsUnrecorded, false); // showing stats means recording them
    showStatsOptions();
  });
  $('recordStats').addEventListener('change', e => {
    writeFlag(KEYS.statsUnrecorded, !e.target.checked);
    showStatsOptions();
  });
  $('viewStats').addEventListener('click', () => openSits($('viewStats')));

  setupClearAll();
}

// Both are on unless turned off. With Display mini-stats off, the line under
// the name goes, and Record stats shows. With that off too, sits aren't
// logged at all (see logSit), and View stats and Your sits say "(paused)".
export function showStatsOptions(animate = true) {
  const display = !readFlag(KEYS.statsHidden);
  const record = !readFlag(KEYS.statsUnrecorded);
  $('glance').hidden = !display;
  $('showStats').checked = display;
  reveal($('recordStatsRow'), !display, animate);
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
    // $('clearSiteYes').disabled = word.value.trim().toLowerCase() !== 'delete';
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
  document.body.classList.toggle('askingClear', on);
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
  try {
    localStorage.clear();
  } catch {}
  if ('caches' in window) for (const key of await caches.keys()) await caches.delete(key);
  if (navigator.serviceWorker)
    for (const reg of await navigator.serviceWorker.getRegistrations()) await reg.unregister();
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

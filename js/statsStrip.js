// The stats strip: the chevron by the name opens a strip of figures under
// the heading, and moves down into the strip's corner to close it again.
// Whether it's open is remembered on this device.
import {$, withoutTransition} from './util.js';
import {KEYS, readFlag, writeFlag} from './storage.js';

export const statsOpen = () => $('statsPanel').classList.contains('open');

export function setStatsPanel(open) {
  $('statsPanel').classList.toggle('open', open);
  $('statsBtn').setAttribute('aria-expanded', open);
  $('statsBtn').setAttribute('aria-label', open ? 'Hide your stats' : 'Show your stats');
  placeChevron();
}

export function setupStatsStrip() {
  addEventListener('resize', placeChevron);
  $('statsBtn').addEventListener('click', () => {
    const open = !statsOpen();
    setStatsPanel(open);
    writeFlag(KEYS.statsOpen, open);
  });
}

// On opening the app: the strip starts as it was last left (closed for
// someone who has never opened it), without animating.
export function restoreStatsStrip() {
  if (readFlag(KEYS.statsOpen)) withoutTransition($('statsPanel'), () => setStatsPanel(true));
}

// How far down the chevron moves to sit in the strip's corner: the strip's
// top (20px below the panel's top) plus a little inset, less the chevron's top.
function placeChevron() {
  const btn = $('statsBtn');
  btn.style.setProperty('--chevY', $('statsPanel').offsetTop + 20 + 4 - btn.offsetTop + 'px');
}

// The full-screen view, Your sits. It grows out of what opened it (the stats
// under the heading, or View stats): its clipping starts at that outline and opens to the whole
// screen, then shrinks back into it on close.
import {$, withoutTransition} from './util.js';
import {forgetCleared} from './log.js';
import {KEYS, readJSON, writeJSON} from './storage.js';

const sitsView = $('sitsView');
const isOpen = view => view.classList.contains('open');

export function setupViews() {
  $('glance').addEventListener('click', () => openSits());
  $('glanceHint').hidden = readJSON(KEYS.sitsOpened, 0) >= 2;
  $('sitsClose').addEventListener('click', closeSits);
  pullToClose(sitsView, closeSits);
  addEventListener('keydown', e => {
    if (e.key === 'Escape') closeSits();
  });
}

/* ---------- Your sits ---------- */

let openedFrom; // what opened it: it shrinks back into that on closing

// From the stats under the heading, or from View stats below the settings.
export function openSits(from = $('glance')) {
  openedFrom = from;
  showView(sitsView, from);
  // The hint chevrons go once Your sits has been opened twice.
  const opened = readJSON(KEYS.sitsOpened, 0) + 1;
  if (opened <= 2) writeJSON(KEYS.sitsOpened, opened);
  if (opened >= 2) $('glanceHint').hidden = true;
}

function closeSits() {
  if (!isOpen(sitsView)) return;
  forgetCleared(); // Undo for a cleared log isn't offered after this
  hideView(sitsView, openedFrom, openedFrom);
}

/* ---------- Opening and closing ---------- */

// An element's outline as a clip-path, measured from the view's own edges
// (the view is the whole screen on a phone, a centred column on a wide screen).
function clipFrom(el, view) {
  const r = el.getBoundingClientRect();
  const v = view.getBoundingClientRect();
  const top = r.top - v.top;
  const right = Math.max(0, v.right - r.right);
  const bottom = v.bottom - r.bottom;
  const left = Math.max(0, r.left - v.left);
  return `inset(${top}px ${right}px ${bottom}px ${left}px round 0)`;
}

// The rest of the page can't be reached (by taps, keyboard or screen
// readers) while a view is open, and doesn't scroll underneath it.
function coverPage(covered) {
  document.body.classList.toggle('viewing', covered);
  for (const el of document.querySelectorAll('header, main, footer')) el.inert = covered;
}

function showView(view, from) {
  // Jump to the outline first, then open from there.
  withoutTransition(view, () => {
    view.style.setProperty('--from', clipFrom(from, view));
    view.classList.remove('open');
    view.scrollTop = 0;
  });
  view.classList.add('open');
  view.inert = false;
  coverPage(true);
  view.querySelector('[aria-label="Close"]').focus({preventScroll: true});
}

function hideView(view, into, focusAfter) {
  view.style.setProperty('--from', clipFrom(into, view));
  view.classList.remove('open');
  view.inert = true;
  coverPage(false);
  focusAfter.focus({preventScroll: true});
}

// Pull down from the top of a view to close it: the view follows the finger
// (with some resistance), and closes if let go far enough down.
function pullToClose(view, close) {
  let y0 = null; // where the finger started, or null if this touch isn't a pull
  let pull = 0; // how far the view has moved down
  const spring = 'transform .35s cubic-bezier(.2,.7,.2,1)';

  view.addEventListener(
    'touchstart',
    e => {
      y0 = view.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
      pull = 0;
    },
    {passive: true}
  );

  view.addEventListener(
    'touchmove',
    e => {
      if (y0 === null) return;
      const dy = e.touches[0].clientY - y0;
      if (dy < 0 && !pull) {
        y0 = null; // scrolling up the view instead
        return;
      }
      e.preventDefault();
      pull = Math.max(0, dy) * 0.5;
      view.style.transition = 'none';
      view.style.transform = `translateY(${pull}px)`;
    },
    {passive: false}
  );

  const release = () => {
    if (y0 === null) return;
    y0 = null;
    if (!pull) return; // a tap, not a pull: leave it be
    const shut = pull > 60;
    // Spring back to place; when closing, this runs alongside the shrink.
    view.style.transition = shut ? `${spring}, clip-path .5s cubic-bezier(.2,.7,.2,1), visibility 0s .5s` : spring;
    view.style.transform = '';
    if (shut) close();
    setTimeout(() => (view.style.transition = ''), shut ? 550 : 400);
    pull = 0;
  };
  view.addEventListener('touchend', release);
  view.addEventListener('touchcancel', release);
}

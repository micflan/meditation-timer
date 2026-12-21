// The full-screen views: Your sits and More. Each grows out of what opened
// it (the stats strip, the More button): its clipping starts at that outline
// and opens to the whole screen, then shrinks back into it on close.
import {$, withoutTransition} from './util.js';
import {forgetCleared} from './log.js';
import {clearBackupNote} from './backup.js';

const sitsView = () => $('sitsView');
const moreView = () => $('moreView');
const isOpen = view => view.classList.contains('open');

export function setupViews() {
  $('stats').addEventListener('click', openSits);
  $('sitsClose').addEventListener('click', closeSits);
  $('moreBtn').addEventListener('click', openMore);
  $('moreClose').addEventListener('click', closeMore);
  pullToClose(sitsView(), closeSits);
  pullToClose(moreView(), closeMore);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    closeSits();
    closeMore();
  });
}

/* ---------- Your sits ----------
   Shrinks back into the stats strip, which stays open. */

function openSits() {
  showView(sitsView(), $('stats'));
}

function closeSits() {
  if (!isOpen(sitsView())) return;
  forgetCleared(); // Undo for a cleared log isn't offered after this
  hideView(sitsView(), $('stats'), $('statsBtn'));
}

/* ---------- More ----------
   Shrinks back into its round button. Its close button is put exactly where
   the More button is on screen, so the chevron can turn into the X in place. */

const BUTTON_ROUND = 22; // the More button's corner radius

function openMore() {
  const r = $('moreBtn').getBoundingClientRect();
  moreView().style.setProperty('--mx', r.left + 'px');
  moreView().style.setProperty('--my', r.top + 'px');
  clearBackupNote();
  showView(moreView(), $('moreBtn'), BUTTON_ROUND);
}

function closeMore() {
  if (isOpen(moreView())) hideView(moreView(), $('moreBtn'), $('moreBtn'), BUTTON_ROUND);
}

/* ---------- Opening and closing ---------- */

// An element's outline as a clip-path, measured from the view's own edges
// (the view is the whole screen on a phone, a centred column on a wide screen).
function clipFrom(el, view, round = 0) {
  const r = el.getBoundingClientRect();
  const v = view.getBoundingClientRect();
  const top = r.top - v.top;
  const right = Math.max(0, v.right - r.right);
  const bottom = v.bottom - r.bottom;
  const left = Math.max(0, r.left - v.left);
  return `inset(${top}px ${right}px ${bottom}px ${left}px round ${round}px)`;
}

// The rest of the page can't be reached (by taps, keyboard or screen
// readers) while a view is open, and doesn't scroll underneath it.
function coverPage(covered) {
  document.body.classList.toggle('viewing', covered);
  document.querySelector('header').inert = covered;
  document.querySelector('main').inert = covered;
}

function showView(view, from, round) {
  // Jump to the outline first, then open from there.
  withoutTransition(view, () => {
    view.style.setProperty('--from', clipFrom(from, view, round));
    view.classList.remove('open');
    view.scrollTop = 0;
  });
  view.classList.add('open');
  view.inert = false;
  coverPage(true);
  view.querySelector('[aria-label="Close"]').focus({preventScroll: true});
}

function hideView(view, into, focusAfter, round) {
  view.style.setProperty('--from', clipFrom(into, view, round));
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

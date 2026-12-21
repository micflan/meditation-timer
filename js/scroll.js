// Scrolling. The dots at the foot of the first screen scroll down to the
// settings, and are shown only while the page is at the top; the up chevrons
// below the settings and at the foot of the page scroll back up to the timer.
// The page snaps to its sections (see base.css). Until you've been down to
// the settings twice, the dots wave on opening the app, to show there's more
// below.
import {$, reducedMotion} from './util.js';
import {KEYS, readJSON, writeJSON} from './storage.js';

// The browser's own smooth scroll: it heads straight for the snapping point
// nearest y, wherever the browser puts it. (A scroll of our own had to guess,
// and in the Home Screen app on iPhone, where the page runs under the status
// bar, it guessed short and the page then jumped the rest of the way.)
export function glideTo(y) {
  scrollTo({top: y, behavior: reducedMotion.matches ? 'auto' : 'smooth'});
}

export function setupScroll() {
  $('toSettings').addEventListener('click', () => glideTo(settingsInView()));
  for (const up of document.querySelectorAll('.toTop')) up.addEventListener('click', () => glideTo(0));

  const dots = $('toSettings');
  const placeDots = () => dots.classList.toggle('away', scrollY > 2);
  addEventListener('scroll', placeDots, {passive: true});
  placeDots();

  hintAtSettings();

  // The settings snap by their top if they're taller than the screen.
  const main = document.querySelector('main');
  const fit = () => main.classList.toggle('tall', settingsTall());
  new ResizeObserver(fit).observe(main);
  new ResizeObserver(fit).observe($('firstProbe'));

  // Safari ignores user-scalable=no, so stop pinch-zoom directly.
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault());
}

// Where to scroll to show the settings: with their bottom at the bottom of
// the screen, or, if they're taller than the screen, their top at the top.
function settingsInView() {
  const main = document.querySelector('main');
  return settingsTall() ? main.offsetTop : main.offsetTop + main.offsetHeight - innerHeight;
}

// Measured against the screen with a browser's toolbars showing, which
// doesn't change as they slide away: measured against the screen as it is,
// the answer could flip while scrolling, and the page jump to the other
// snapping point.
const settingsTall = () => document.querySelector('main').offsetHeight > $('firstProbe').offsetHeight;

// A visit is counted each time the page goes from the timer down to the
// settings, by tapping the dots or by scrolling.
function hintAtSettings() {
  let visits = readJSON(KEYS.settingsVisits, 0);
  if (visits >= 2) return;
  const dots = $('toSettings');
  dots.classList.add('wave');

  let down = false;
  const onScroll = () => {
    const nowDown = scrollY > innerHeight / 3;
    if (nowDown && !down) {
      dots.classList.remove('wave');
      writeJSON(KEYS.settingsVisits, ++visits);
      if (visits >= 2) removeEventListener('scroll', onScroll);
    }
    down = nowDown;
  };
  addEventListener('scroll', onScroll, {passive: true});
}

// Scrolling, as a gentle glide, slower than the browser's own. The down
// chevron at the foot of the first screen scrolls to the settings, and is shown
// only while the page is at the top; the up chevrons below the settings and
// at the foot of the page scroll back up to the timer (the one below the
// settings points down to your data at first). The page snaps to its
// sections (see base.css). Until you've been down to the settings twice, the
// chevron nudges on opening the app, to show there's more below.
import {$, reducedMotion} from './util.js';
import {KEYS, readJSON, writeJSON} from './storage.js';

let glide = 0; // the animation frame of a glide in progress

// Snapping would catch each step of a glide, so it's off while one runs. A
// glide must end exactly on a snapping point, or the page jumps to it after.
const snapping = on => document.documentElement.classList.toggle('gliding', !on);

function stopGlide() {
  cancelAnimationFrame(glide);
  snapping(true);
}

export function glideTo(y, ms = 900) {
  cancelAnimationFrame(glide);
  snapping(false);
  if (reducedMotion.matches) ms = 1;
  const from = scrollY;
  const to = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
  const t0 = performance.now();
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // in and out
  const step = now => {
    const t = Math.min(1, (now - t0) / ms);
    scrollTo(0, from + (to - from) * ease(t));
    if (t < 1) glide = requestAnimationFrame(step);
    else snapping(true);
  };
  glide = requestAnimationFrame(step);
}

export function setupScroll() {
  $('toSettings').addEventListener('click', () => glideTo(settingsInView()));
  $('pageTop').addEventListener('click', () => glideTo(0));
  setupSettingsChevron();

  const down = $('toSettings');
  const placeDown = () => down.classList.toggle('away', scrollY > 2);
  addEventListener('scroll', placeDown, {passive: true});
  placeDown();

  hintAtSettings();

  // The settings snap by their top if they're taller than the screen.
  const main = document.querySelector('main');
  const fit = () => main.classList.toggle('tall', settingsTall());
  new ResizeObserver(fit).observe(main);
  new ResizeObserver(fit).observe($('firstProbe'));

  // A finger on the screen takes over from a glide in progress.
  addEventListener('touchstart', stopGlide, {passive: true});
  addEventListener('wheel', stopGlide, {passive: true});

  // Safari ignores user-scalable=no, so stop pinch-zoom directly.
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault());
}

// Where to scroll to show the settings: with their bottom at the bottom of
// the screen, or, if they're taller than the screen, their top at the top.
function settingsInView() {
  const main = document.querySelector('main');
  if (!settingsTall()) return main.offsetTop + main.offsetHeight - innerHeight;
  return main.offsetTop - parseFloat(getComputedStyle(main).scrollMarginTop); // just below the status bar in the Home Screen app (see base.css)
}

// Measured against the screen with a browser's toolbars showing, which
// doesn't change as they slide away: measured against the screen as it is,
// the answer could flip while scrolling, and the page jump to the other
// snapping point.
const settingsTall = () => document.querySelector('main').offsetHeight > $('firstProbe').offsetHeight;

// The chevron at the foot of the settings: each time it comes into view it
// points down, to your data below, then after a few seconds turns up, back
// to the timer.
function setupSettingsChevron() {
  const chev = $('settingsChev');
  let turn = 0; // the timer that turns it up
  const point = down => {
    chev.classList.toggle('down', down);
    chev.classList.toggle('up', !down);
    chev.setAttribute('aria-label', down ? 'Down to your data' : 'Back to the timer');
  };
  new IntersectionObserver(([e]) => {
    clearTimeout(turn);
    if (e.isIntersecting) turn = setTimeout(() => point(false), 1500);
    else point(true); // out of sight: ready to point down again next time
  }).observe(chev);
  chev.addEventListener('click', () => {
    const down = chev.classList.contains('down');
    glideTo(down ? document.documentElement.scrollHeight : 0); // the bottom of the page, or the top
  });
}

// A visit is counted each time the page goes from the timer down to the
// settings, by tapping the chevron or by scrolling.
function hintAtSettings() {
  let visits = readJSON(KEYS.settingsVisits, 0);
  if (visits >= 2) return;
  const chevron = $('toSettings');
  chevron.classList.add('nudge');

  let down = false;
  const onScroll = () => {
    const nowDown = scrollY > innerHeight / 3;
    if (nowDown && !down) {
      chevron.classList.remove('nudge');
      writeJSON(KEYS.settingsVisits, ++visits);
      if (visits >= 2) removeEventListener('scroll', onScroll);
    }
    down = nowDown;
  };
  addEventListener('scroll', onScroll, {passive: true});
}

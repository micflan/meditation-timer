// Scrolling, as a gentle glide, slower than the browser's own. The down
// chevron at the foot of the first screen scrolls to the settings, and is shown
// only while the page is at the top. The chevron below the settings points
// down to your data at first, then up, back to the timer; With metta, at the
// foot of the page, goes back to the timer too. The page snaps to its
// sections (see base.css). Until you've been down to the settings twice, the
// chevron nudges on opening the app, to show there's more below.
import {$, frameGap, reducedMotion} from './util.js';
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
  $('toSettings').addEventListener('click', () => glideTo(inView(document.querySelector('main'))));
  $('metta').addEventListener('click', () => glideTo(0));
  setupMettaMark();
  setupSettingsChevron();

  const down = $('toSettings');
  const placeDown = () => down.classList.toggle('away', scrollY > 2);
  addEventListener('scroll', placeDown, {passive: true});
  placeDown();

  hintAtSettings();

  // The settings and the section below them snap by their top if they're
  // taller than the screen.
  const sections = document.querySelectorAll('main, footer');
  const fit = () => sections.forEach(el => el.classList.toggle('tall', isTall(el)));
  for (const el of [...sections, $('firstProbe')]) new ResizeObserver(fit).observe(el);

  // Inside a section taller than the screen, snapping is off, so it scrolls
  // freely; it comes back on once the screen spans two sections, which then
  // settle as usual. (Left on, iOS keeps pulling a tall section back to its
  // top.)
  const inside = () => {
    const top = scrollY + frameGap();
    const bottom = scrollY + innerHeight - frameGap();
    const covered = [...sections].some(el => el.offsetTop <= top + 1 && el.offsetTop + el.offsetHeight >= bottom - 1);
    document.documentElement.classList.toggle('inside', covered);
  };
  addEventListener('scroll', inside, {passive: true});
  addEventListener('resize', inside);

  // A finger on the screen takes over from a glide in progress.
  addEventListener('touchstart', stopGlide, {passive: true});
  addEventListener('wheel', stopGlide, {passive: true});

  // Safari ignores user-scalable=no, so stop pinch-zoom directly.
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault());
}

// Where to scroll to show a section: with its bottom at the bottom of the
// screen, or, if it's taller than the screen, its top at the top (just below
// the status bar in the Home Screen app, see base.css; inside the frame on a
// computer, see frame.css). The same points the page snaps to.
function inView(el) {
  if (!isTall(el)) return el.offsetTop + el.offsetHeight - innerHeight + frameGap();
  return el.offsetTop - parseFloat(getComputedStyle(el).scrollMarginTop) - frameGap();
}

// Measured against the screen with a browser's toolbars showing, which
// doesn't change as they slide away: measured against the screen as it is,
// the answer could flip while scrolling, and the page jump to the other
// snapping point.
const isTall = el => el.offsetHeight > $('firstProbe').offsetHeight;

// The chevron at the foot of the settings: each time it comes into view it
// points up, back to the timer, then after half a second turns down, to your
// data below, and two seconds later, up again.
function setupSettingsChevron() {
  const chev = $('settingsChev');
  let turns = []; // the timers that turn it
  const point = down => {
    chev.classList.toggle('down', down);
    chev.classList.toggle('up', !down);
    chev.setAttribute('aria-label', down ? 'Down to your data' : 'Back to the timer');
  };
  new IntersectionObserver(([e]) => {
    turns.forEach(clearTimeout);
    point(false); // up, as it comes into view (and ready for next time)
    if (e.isIntersecting) turns = [setTimeout(() => point(true), 500), setTimeout(() => point(false), 2500)];
  }).observe(chev);
  chev.addEventListener('click', () => {
    const down = chev.classList.contains('down');
    glideTo(down ? inView(document.querySelector('footer')) : 0); // your data, or the top
  });
}

// With metta, at the foot of the page: a moment after it comes into view its
// heart turns into a Dharma wheel, then back into a heart.
function setupMettaMark() {
  const metta = $('metta');
  let timers = [];
  new IntersectionObserver(([e]) => {
    timers.forEach(clearTimeout);
    metta.classList.remove('turning');
    if (!e.isIntersecting) return;
    timers = [
      setTimeout(() => metta.classList.add('turning'), 1000),
      setTimeout(() => metta.classList.remove('turning'), 2800)
    ];
  }).observe(metta);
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

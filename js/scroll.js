// Scrolling. The dots at the foot of the first screen scroll down to the
// settings, or back up if you're already down there: a gentle glide, slower
// than the browser's own. Until you've been down to the settings twice, the
// dots wave on opening the app, to show there's more below.
import {$} from './util.js';
import {KEYS, readJSON, writeJSON} from './storage.js';

let glide = 0; // the animation frame of a glide in progress

export function glideTo(y, ms = 900) {
  cancelAnimationFrame(glide);
  const from = scrollY;
  const to = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
  const t0 = performance.now();
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // in and out
  const step = now => {
    const t = Math.min(1, (now - t0) / ms);
    scrollTo(0, from + (to - from) * ease(t));
    if (t < 1) glide = requestAnimationFrame(step);
  };
  glide = requestAnimationFrame(step);
}

export function setupScroll() {
  $('toSettings').addEventListener('click', () => {
    const down = scrollY > innerHeight / 3;
    glideTo(down ? 0 : document.querySelector('main').offsetTop);
  });

  hintAtSettings();

  // A finger on the screen takes over from a glide in progress.
  const stop = () => cancelAnimationFrame(glide);
  addEventListener('touchstart', stop, {passive: true});
  addEventListener('wheel', stop, {passive: true});

  // Safari ignores user-scalable=no, so stop pinch-zoom directly.
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault());
}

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

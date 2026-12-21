// Scrolling. The dots at the foot of the first screen scroll down to the
// settings, or back up if you're already down there: a gentle glide, slower
// than the browser's own.
import {$} from './util.js';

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

  // A finger on the screen takes over from a glide in progress.
  const stop = () => cancelAnimationFrame(glide);
  addEventListener('touchstart', stop, {passive: true});
  addEventListener('wheel', stop, {passive: true});

  // Safari ignores user-scalable=no, so stop pinch-zoom directly.
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault());
}

// Small helpers used all over the app.

export const $ = id => document.getElementById(id);

export const isIOS =
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPads report as Mac
export const isAndroid = /Android/.test(navigator.userAgent);

// The person has asked their device for less motion.
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Show or hide an element by growing it into place, or shrinking it away:
// its height, padding and top margin ease from nothing (or to nothing) as it
// fades. Without `animate`, or with less motion asked for, it just appears
// or goes. A change of mind halfway turns it round from where it is.
const GROWN = ['height', 'paddingTop', 'paddingBottom', 'marginTop', 'opacity'];
const sizeOf = el => {
  const cs = getComputedStyle(el);
  return Object.fromEntries(GROWN.map(p => [p, cs[p]]));
};

export function reveal(el, show, animate = true) {
  if (show === (el._shown ?? !el.hidden)) return;
  el._shown = show;
  const now = el._grow ? sizeOf(el) : null; // halfway: start from here
  el._grow?.cancel();
  el.style.overflow = '';
  el.style.minHeight = '';
  el.hidden = false;
  if (!animate || reducedMotion.matches || !el.animate) {
    el.hidden = !show;
    return;
  }
  const open = sizeOf(el); // its natural size
  const shut = {height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', opacity: 0};
  el.style.overflow = 'hidden';
  el.style.minHeight = '0';
  el._grow = el.animate([now ?? (show ? shut : open), show ? open : shut], {
    duration: 350,
    easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)'
  });
  el._grow.onfinish = () => {
    el._grow = null;
    el.style.overflow = '';
    el.style.minHeight = '';
    el.hidden = !show;
  };
}

// Jump straight to a new look without animating, then let transitions run
// again for whatever changes next.
export function withoutTransition(el, change) {
  el.style.transition = 'none';
  change();
  el.getBoundingClientRect(); // apply the jump now
  el.style.transition = '';
}

/* ---------- Text ---------- */

// "1 sit", "3 sits"
export const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

// Milliseconds as minutes and seconds, rounded up: "7:30".
export function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// "61h 20m", or "45 min" under an hour. Units are wrapped for smaller type.
export function hm(min, small = true) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const unit = t => (small ? `<small>${t}</small>` : t);
  return h ? `${h}${unit('h')} ${m}${unit('m')}` : `${m}${unit(' min')}`;
}

/* ---------- Dates ---------- */

export const DAY = 864e5; // milliseconds in a day
export const DAY_FMT = {weekday: 'short', day: 'numeric', month: 'short'};

// Local date, e.g. "2026-12-17".
export function dayKey(ms) {
  const d = new Date(ms);
  const two = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
}

// Day number for a local date, so consecutive days differ by exactly 1.
export function dayNum(ms) {
  const d = new Date(ms);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
}

// The local date (at midnight) for a day number.
export function fromDayNum(n) {
  const d = new Date(n * DAY);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

// Day number of the Monday that starts the week containing day `n`.
export const mondayOf = n => n - ((fromDayNum(n).getDay() + 6) % 7);

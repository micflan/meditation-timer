// The settings below the timer: length, warm-up, and the bells.
import {$, frameGap} from './util.js';
import {state, saveSettings, PRESETS, WARMS, PATTERNS, BREATH_SPLITS} from './state.js';
import {render} from './render.js';
import {glideTo} from './scroll.js';

// Save a change and show it.
function changed() {
  saveSettings();
  render();
}

export function setupControls() {
  // Buttons for each choice, made from the lists in state.js.
  $('presets').innerHTML = PRESETS.map(m => `<button data-m="${m}">${m}</button>`).join('');
  $('warm').innerHTML = WARMS.map(([w, label]) => `<button data-w="${w}">${label}</button>`).join('');
  $('patterns').innerHTML = Object.entries(PATTERNS)
    .map(([k, p]) => `<button data-p="${k}"><span>${p.name}</span><small></small></button>`)
    .join('');
  $('split').innerHTML = Object.entries(BREATH_SPLITS)
    .map(([k, v]) => `<button data-s="${k}">${v.name}</button>`)
    .join('');

  // Each group has one listener; the tapped button says which value it is.
  const tapped = (e, key) => e.target.closest('button')?.dataset[key];

  // Length
  $('presets').addEventListener('click', e => {
    const m = +tapped(e, 'm');
    if (m) setMinutes(m);
  });
  $('custom').addEventListener('change', e => {
    const m = Math.round(+e.target.value);
    if (m >= 1 && m <= 180) setMinutes(m);
  });

  // Warm up
  $('warm').addEventListener('click', e => {
    const w = tapped(e, 'w');
    if (w === undefined) return;
    state.warm = +w;
    changed();
  });

  // Bells: which meditation
  $('patterns').addEventListener('click', e => {
    const k = tapped(e, 'p');
    if (!PATTERNS[k]) return;
    state.pattern = k;
    changed();
    scrollForOptions();
  });

  // Mindfulness of Breathing: stage lengths
  $('split').addEventListener('click', e => {
    const k = tapped(e, 's');
    if (!BREATH_SPLITS[k]) return;
    state.breathSplit = k;
    changed();
  });

  // Your own bells: halfway, add a bell, remove a bell
  $('mid').addEventListener('change', e => {
    state.midBell = e.target.checked;
    changed();
  });
  $('addMark').addEventListener('submit', e => {
    e.preventDefault();
    const m = Math.round(+$('markIn').value);
    if (m < 1 || m > 179) return;
    state.marks = [...new Set([...state.marks, m])].sort((a, b) => a - b);
    $('markIn').value = '';
    changed();
  });
  $('marks').addEventListener('click', e => {
    const m = +e.target.dataset.del;
    if (!m) return;
    state.marks = state.marks.filter(x => x !== m);
    changed();
  });
}

function setMinutes(m) {
  state.minutes = m;
  if (state.status === 'done') state.status = 'idle';
  changed();
}

// After picking a meditation: bring its own options (stage lengths for the
// breathing practice, your bells for Custom) into view if they're below the
// bottom of the screen; picking one without options (Metta) goes back to
// where you were before that scroll.
let scrolledFrom = null;

function scrollForOptions() {
  const max = document.documentElement.scrollHeight - innerHeight;
  const box = state.pattern === 'breath' ? $('splitBox') : state.pattern === 'custom' ? $('bells') : null;
  let to = scrollY;
  if (box) {
    const over = box.getBoundingClientRect().bottom + 24 - (innerHeight - frameGap());
    if (over > 0) {
      scrolledFrom ??= scrollY;
      to = scrollY + over;
    }
  } else {
    to = scrolledFrom ?? scrollY;
    scrolledFrom = null;
  }
  to = Math.min(to, Math.max(0, max));
  if (Math.abs(to - scrollY) > 1) glideTo(to, 600);
}

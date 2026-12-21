// Timer actions: begin, pause, resume, finish, and the tick that rings the
// bells on time.
//
// The timer stores the END time and compares it to the clock, rather than
// counting ticks, so it stays accurate even if the browser slows the page down.
import {$} from './util.js';
import {state, isBusy, bellTimes, totalMs} from './state.js';
import {bell, ringOnSilent, wakeAudio} from './bell.js';
import {logSit} from './log.js';
import {render, renderDial} from './render.js';

export function setupTimer() {
  $('go').addEventListener('click', () => {
    if (state.status === 'running') pause();
    else if (state.status === 'paused') resume();
    else begin();
  });
  $('stop').addEventListener('click', () => finish(false));

  // The screen lock is let go when the page is hidden; ask again on return.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.status === 'running') keepAwake();
  });

  setInterval(tick, 250);
}

let silentOffTimer = 0;

function begin() {
  clearTimeout(silentOffTimer);
  ringOnSilent(true); // before sound starts, so the first bell rings too
  wakeAudio();
  state.rung = new Set();
  state.status = 'running';
  keepAwake();
  if (state.warm > 0) {
    // Settle in first; no bell yet.
    state.phase = 'warm';
    state.endAt = Date.now() + state.warm * 1000;
  } else {
    startSit();
  }
  render();
}

// The sit proper: first bell, and the clock for the sit starts now.
function startSit() {
  state.phase = 'sit';
  state.startAt = Date.now();
  state.endAt = state.startAt + totalMs();
  bell();
}

function pause() {
  state.left = state.endAt - Date.now();
  state.status = 'paused';
  render();
}

function resume() {
  state.endAt = Date.now() + state.left;
  state.status = 'running';
  keepAwake();
  render();
}

function finish(completed) {
  letScreenSleep();
  if (state.phase === 'warm') {
    // Ended during warm-up: nothing to log.
    state.status = 'idle';
    ringOnSilent(false);
    return render();
  }
  const leftMs = state.status === 'paused' ? state.left : Math.max(0, state.endAt - Date.now());
  const sat = completed ? state.minutes : Math.round((totalMs() - leftMs) / 60000);
  if (completed) {
    // Three bells to close.
    bell(0);
    bell(4);
    bell(8);
  }
  if (sat >= 1) logSit({start: state.startAt, planned: state.minutes, minutes: sat});
  state.status = completed ? 'done' : 'idle';
  // Back to normal audio: straight away if ended early, otherwise once the
  // closing bells have faded (about 17 s), unless another sit has started by then.
  if (completed) {
    silentOffTimer = setTimeout(() => {
      if (!isBusy()) ringOnSilent(false);
    }, 18000);
  } else {
    ringOnSilent(false);
  }
  render();
}

// Four times a second: updates the display and rings bells on time.
function tick() {
  if (state.status !== 'running') return;
  if (state.phase === 'warm') {
    // Warm-up over? Start the sit.
    if (Date.now() >= state.endAt) startSit();
    return renderDial();
  }
  const left = state.endAt - Date.now();
  const elapsed = totalMs() - left;
  // Ring any bell whose time has come and that hasn't rung yet. If several
  // are due at once (e.g. the screen was off), ring just one.
  const due = bellTimes().filter(t => elapsed >= t && !state.rung.has(t));
  if (due.length) {
    due.forEach(t => state.rung.add(t));
    bell();
  }
  if (left <= 0) finish(true);
  else renderDial();
}

/* ---------- Keeping the screen awake (where the browser allows it) ---------- */

let wake = null;

async function keepAwake() {
  try {
    wake = await navigator.wakeLock?.request('screen');
  } catch {
    wake = null;
  }
}

function letScreenSleep() {
  wake?.release?.();
  wake = null;
}

// Drawing the screen from the state: the ring, the buttons under it, and the
// settings controls. render() redraws everything, after anything changes;
// renderDial() redraws just the ring and buttons, four times a second during a sit.
import {$, fmt} from './util.js';
import {state, isBusy, totalMs, PRESETS, PATTERNS, stageLengths, bellTimes, stageAt} from './state.js';
import {setSitting} from './sitting.js';
import {showUpdate} from './updates.js';

const RADIUS = 45; // of the ring, in the dial's 100 × 100 drawing
const CIRC = 282.7; // circumference of the ring (2 × π × 45)

// A point on the ring, a fraction of the way round clockwise from 12 o'clock.
// (The drawing is turned a quarter, so angle 0 is at the top.)
function onRing(fraction) {
  const a = 2 * Math.PI * fraction;
  return {x: 50 + RADIUS * Math.cos(a), y: 50 + RADIUS * Math.sin(a)};
}

export function render() {
  renderDial();
  renderSettings();
  setSitting(isBusy());
  showUpdate();
}

export function renderDial() {
  const total = totalMs();
  const busy = isBusy();
  const warming = busy && state.phase === 'warm';
  const left = timeLeft();
  const gone = warming ? 0 : 1 - left / total; // fraction of the sit gone by

  $('time').textContent = fmt(left); // during warm-up: time until the first bell
  // The ring empties clockwise from 12 o'clock, the same way round as the bell
  // dots. A negative offset slides the drawn stretch forward, leaving a gap behind it.
  $('arc').style.strokeDashoffset = -CIRC * gone;
  // The progress dot sits where the ring has emptied to.
  const dot = onRing(gone);
  $('startMark').setAttribute('cx', dot.x);
  $('startMark').setAttribute('cy', dot.y);

  $('status').textContent = statusText(warming, total - left);
  // Under the status: the stage's name during a preset sit; before it starts
  // (and while settling in), which meditation is chosen.
  const {name, stages} = PATTERNS[state.pattern];
  $('stageName').textContent = !stages ? '' : busy && !warming ? stages[stageAt(total - left) - 1] : name;

  $('go').textContent = state.status === 'running' ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Begin';
  $('stop').classList.toggle('on', busy);

  // A dot on the ring for every bell; dimmed once it has rung.
  $('ticks').innerHTML = bellTimes()
    .map(t => {
      const p = onRing(t / total);
      return `<circle class="tick${state.rung.has(t) ? ' rung' : ''}" cx="${p.x}" cy="${p.y}" r="1.8"/>`;
    })
    .join('');
}

// Milliseconds left: of the warm-up while settling in, otherwise of the sit.
function timeLeft() {
  if (state.status === 'running') return state.endAt - Date.now();
  if (state.status === 'paused') return state.left;
  if (state.status === 'done') return 0;
  return totalMs(); // idle: the whole sit
}

// The line under the time.
function statusText(warming, elapsed) {
  if (state.status === 'paused') return 'Paused';
  if (warming) return 'Settling in';
  if (state.status === 'running') return stageLabel(elapsed);
  return state.status === 'done' ? 'Sit complete' : 'Ready';
}

// "Stage 2 of 5" for preset patterns, otherwise just "Sitting".
function stageLabel(elapsed) {
  if (state.pattern === 'custom') return 'Sitting';
  return 'Stage ' + stageAt(elapsed) + ' of ' + stageLengths().length;
}

function renderSettings() {
  const pressed = (selector, isOn) => {
    for (const b of document.querySelectorAll(selector)) b.setAttribute('aria-pressed', isOn(b.dataset));
  };
  pressed('#presets button', d => +d.m === state.minutes);
  $('custom').value = PRESETS.includes(state.minutes) ? '' : state.minutes;
  pressed('#warm button', d => +d.w === state.warm);
  pressed('#patterns button', d => d.p === state.pattern);
  pressed('#split button', d => d.s === state.breathSplit);

  // Each pattern shows a short summary beside its name.
  for (const b of document.querySelectorAll('#patterns button')) {
    const k = b.dataset.p;
    b.querySelector('small').textContent = k === 'custom' ? ownSummary() : stageSummary(stageLengths(k));
  }

  // Only the chosen meditation's own options show.
  $('bells').classList.toggle('off', state.pattern !== 'custom');
  $('splitBox').classList.toggle('off', state.pattern !== 'breath');

  // Your own bells: the halfway bell and the list of extra bells.
  $('mid').checked = state.midBell;
  $('marks').innerHTML = state.marks
    .map(m => {
      const after = m >= state.minutes;
      return (
        `<span class="chip${after ? ' out' : ''}">${m} min${after ? ' (after end)' : ''}` +
        `<button data-del="${m}" aria-label="Remove bell at ${m} minutes">✕</button></span>`
      );
    })
    .join('');
}

// "5 × 9:00" when every stage is the same, else "7:30 · 7:30 · 15:00 · 15:00".
function stageSummary(lens) {
  return lens.every(l => l === lens[0]) ? lens.length + ' × ' + fmt(lens[0]) : lens.map(fmt).join(' · ');
}

// Summary for "Your own bells", e.g. "Halfway, 5, 25 min".
function ownSummary() {
  const parts = [];
  if (state.midBell) parts.push('Halfway');
  if (state.marks.length) parts.push(state.marks.join(', ') + ' min');
  return parts.join(', ') || 'Start and end';
}

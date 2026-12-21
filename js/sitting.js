// Sitting mode: while a sit runs, the ring group moves to the centre of a
// black screen and everything else fades away. Taps away from the buttons
// dim the screen step by step.
import {$, frameGap, reducedMotion} from './util.js';

let sitting = false;

// Dimming steps: each tap away from the buttons moves to the next, then back
// to none. The end of a sit always clears it.
const DIM = [0, 0.5, 0.75, 1];
let dimStep = 0;

export function setupSitting() {
  addEventListener('resize', placeDimHint);
  new ResizeObserver(placeDimHint).observe($('focus'));

  // Listens before the buttons do (capture), so that when the screen is fully
  // dark a tap on a button only brings the light back, without pausing or
  // ending the sit.
  document.addEventListener(
    'click',
    e => {
      if (!sitting) return;
      const onButton = e.target.closest('button, a, input, select, label, #update');
      if (!onButton) return setDim((dimStep + 1) % DIM.length);
      if (DIM[dimStep] < 1) return; // the button works as usual
      e.stopPropagation();
      e.preventDefault();
      setDim(0);
    },
    true
  );
}

// Sitting mode on or off. The ring group slides between its place on the
// page and the centre of the screen: measure where it is, switch the layout,
// measure again, then animate from the old spot to the new one. Across, it's
// lined up by its centre, not its left edge: its contents are centred, and on
// a wide screen the group is wider during a sit.
export function setSitting(on) {
  if (on === sitting) return;
  sitting = on;
  if (!on) setDim(0);
  const el = $('focus');
  const before = el.getBoundingClientRect();
  document.body.classList.toggle('sitting', on);
  placeDimHint();
  if (reducedMotion.matches) return;
  const after = el.getBoundingClientRect();
  el.style.transition = 'none';
  const dx = before.left + before.width / 2 - (after.left + after.width / 2);
  el.style.transform = `translate(${dx}px, ${before.top - after.top}px)`;
  el.getBoundingClientRect(); // apply the jump before animating back
  el.style.transition = 'transform .7s cubic-bezier(.2,.7,.2,1)';
  el.style.transform = '';
}

function setDim(step) {
  dimStep = step;
  $('dimmer').style.opacity = DIM[step];
  document.querySelectorAll('#dimHint i').forEach((dot, i) => dot.classList.toggle('on', i === step));
}

// "Tap screen to dim" sits halfway between the bottom of the note under the
// buttons and the bottom of the screen. Measured from the layout (offsets
// ignore the group's slide into place), and again whenever the group changes
// size, as when End sit opens up.
function placeDimHint() {
  if (!sitting) return;
  const note = document.querySelector('.foot');
  const noteBottom = $('focus').offsetTop + note.offsetTop + note.offsetHeight; // the group's frame is the whole screen
  $('dimHint').style.top = (noteBottom + innerHeight - frameGap()) / 2 + 'px';
}

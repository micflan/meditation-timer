// The two charts in Your sits, drawn as plain SVG in one colour. Tapping (or
// hovering, or focusing) a bar or a day shows its numbers in the line below.
import {$, plural, DAY_FMT, dayNum, fromDayNum, mondayOf} from './util.js';

// Minutes each week, the last 12 weeks (weeks start on Monday).
export function renderWeeks(sits) {
  const W = 340; // drawing width
  const H = 150; // drawing height
  const left = 30; // room for the scale's labels
  const top = 14; // top of the tallest possible bar
  const base = 118; // the baseline the bars stand on
  const n = 12; // weeks shown

  const today = dayNum(Date.now());
  const monday = mondayOf(today);
  const weeks = Array.from({length: n}, (_, i) => ({start: monday - (n - 1 - i) * 7, min: 0, count: 0}));
  for (const s of sits) {
    const i = n - 1 - Math.floor((monday + 7 - 1 - dayNum(s.start)) / 7);
    if (i >= 0 && i < n) {
      weeks[i].min += s.minutes;
      weeks[i].count++;
    }
  }

  // The scale's top: a round number at or above the tallest bar.
  const max = Math.max(...weeks.map(w => w.min));
  const SCALES = [60, 90, 120, 180, 240, 300, 360, 480, 600, 900, 1200, 1800, 2400, 3600];
  const scaleTop = SCALES.find(v => v >= max) || Math.ceil(max / 600) * 600;
  const y = v => base - ((base - top) * v) / scaleTop;

  const slot = (W - left) / n;
  const bw = slot - 4; // bar width
  const fmtDay = n => fromDayNum(n).toLocaleDateString(undefined, {day: 'numeric', month: 'short'});

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Minutes sat each week for the last 12 weeks">`;
  // Two quiet gridlines, labelled at the left, and the baseline.
  for (const v of [scaleTop / 2, scaleTop]) {
    svg += `<line class="grid" x1="${left}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="0" y="${y(v) + 3}">${v}</text>`;
  }
  svg += `<line class="grid" x1="${left}" x2="${W}" y1="${base}" y2="${base}"/>`;
  weeks.forEach((w, i) => {
    const x = left + i * slot + 2;
    if (w.min) {
      // A bar with rounded top corners, standing on the baseline.
      const h = Math.max(base - y(w.min), 3);
      const r = Math.min(4, h, bw / 2);
      svg += `<path data-i="${i}" class="bar" d="M${x} ${base}V${base - h + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${base}z"/>`;
    }
    if (i % 4 === 0 || i === n - 1) {
      svg += `<text x="${x + bw / 2}" y="${base + 16}" text-anchor="middle">${i === n - 1 ? 'This week' : fmtDay(w.start)}</text>`;
    }
    svg += `<rect class="hit" data-hit="${i}" tabindex="0" x="${x - 2}" y="0" width="${slot}" height="${H}" aria-label="Week of ${fmtDay(w.start)}: ${w.min} minutes"/>`;
  });
  $('weeks').innerHTML = svg + '</svg>'; // numbers and dates only

  readout($('weeks'), $('weeksOut'), n - 1, i => {
    const w = weeks[i];
    return `${i === n - 1 ? 'This week' : 'Week of ' + fmtDay(w.start)}: <b>${w.min} min</b>, ${plural(w.count, 'sit')}`;
  });
}

// Days you sat, the last 20 weeks: one square a day, darker to brighter with minutes.
export function renderCalendar(sits) {
  const cols = 20; // weeks shown
  const cell = 12; // size of a day's square
  const gap = 3; // space between squares
  const left = 18; // room for the day labels
  const top = 16; // room for the month labels

  const today = dayNum(Date.now());
  const first = mondayOf(today) - (cols - 1) * 7;
  const byDay = new Map(); // day number -> {min, count}
  for (const s of sits) {
    const n = dayNum(s.start);
    if (n < first) continue;
    const v = byDay.get(n) || {min: 0, count: 0};
    v.min += s.minutes;
    v.count++;
    byDay.set(n, v);
  }
  const shade = m => (!m ? 0 : m <= 15 ? 1 : m <= 30 ? 2 : m <= 45 ? 3 : 4); // the c0 to c4 colours

  const W = left + cols * (cell + gap);
  const H = top + 7 * (cell + gap);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Calendar of the days you sat in the last 20 weeks">`;
  ['M', '', 'W', '', 'F', '', ''].forEach((t, r) => {
    if (t) svg += `<text x="0" y="${top + r * (cell + gap) + 9}">${t}</text>`;
  });
  let lastMonth = -1;
  for (let c = 0; c < cols; c++) {
    const weekStart = fromDayNum(first + c * 7);
    if (weekStart.getMonth() !== lastMonth) {
      // Month name above the first week of each month.
      lastMonth = weekStart.getMonth();
      if (c < cols - 1) {
        svg += `<text x="${left + c * (cell + gap)}" y="10">${weekStart.toLocaleDateString(undefined, {month: 'short'})}</text>`;
      }
    }
    for (let r = 0; r < 7; r++) {
      const n = first + c * 7 + r;
      if (n > today) continue;
      const x = left + c * (cell + gap);
      const y = top + r * (cell + gap);
      svg +=
        `<rect data-i="${n}" class="c${shade(byDay.get(n)?.min)}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3"/>` +
        `<rect class="hit" data-hit="${n}" x="${x - gap / 2}" y="${y - gap / 2}" width="${cell + gap}" height="${cell + gap}"/>`;
    }
  }
  $('cal').innerHTML = svg + '</svg>';

  readout($('cal'), $('calOut'), today, n => {
    const v = byDay.get(n);
    const name = n === today ? 'Today' : fromDayNum(n).toLocaleDateString(undefined, DAY_FMT);
    return v ? `${name}: <b>${v.min} min</b>${v.count > 1 ? ', ' + v.count + ' sits' : ''}` : `${name}: no sit`;
  });
}

// Connect a chart's hit areas to its readout line: the item under the finger
// (or pointer, or focus) is highlighted and `say(i)` gives its text.
function readout(box, out, initial, say) {
  const show = i => {
    out.innerHTML = say(i);
    box.querySelectorAll('[data-i]').forEach(el => el.classList.toggle('sel', +el.dataset.i === i));
  };
  box.querySelectorAll('.hit').forEach(h => {
    const i = +h.dataset.hit;
    h.addEventListener('pointerenter', () => show(i));
    h.addEventListener('click', () => show(i));
    h.addEventListener('focus', () => show(i));
  });
  show(initial);
}

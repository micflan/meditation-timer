// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Settings } from '../src/sit.ts';
import {
  DEFAULTS, bellTimes, buildQueue, itemMs, positionOf, silences, stageLengths,
  stageAt, stats, cleanSettings, BELL_MS, END_MS,
} from '../src/sit.ts';
import { bellWav, silenceWav } from '../src/wav.ts';

const S = (p: Partial<Settings>): Settings => ({ ...DEFAULTS, ...p });
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

test('stage lengths are exact proportions', () => {
  assert.deepEqual(stageLengths(S({ pattern: 'breath', breathSplit: 'long', minutes: 45 })), [450000, 450000, 900000, 900000]);
  assert.deepEqual(stageLengths(S({ pattern: 'metta', minutes: 45 })), [540000, 540000, 540000, 540000, 540000]);
  assert.deepEqual(stageLengths(S({ pattern: 'breath', minutes: 30 })), [450000, 450000, 450000, 450000]);
});

test('own bells: halfway plus marks, merged and in range', () => {
  assert.deepEqual(bellTimes(S({ minutes: 20, midBell: true, marks: [10, 5, 25] })), [300000, 600000]);
  assert.deepEqual(bellTimes(S({ minutes: 20, midBell: false, marks: [] })), []);
});

test('silence splits into power-of-two files that add up', () => {
  for (const ms of [62.5, 1000, 432000, 540000, 3600000, 7 * 60000 + 12800]) {
    const parts = silences(ms);
    assert.ok(Math.abs(sum(parts.map(itemMs)) - ms) <= 31.25, `${ms}`);
    assert.ok(parts.length <= 26, `${ms}: ${parts.length} files`);
  }
});

test('queue puts every bell at its time', () => {
  const cases = [
    S({ minutes: 45, pattern: 'metta', warm: 30 }),
    S({ minutes: 45, pattern: 'breath', breathSplit: 'long' }),
    S({ minutes: 20, marks: [3, 17], midBell: true, warm: 15 }),
    S({ minutes: 1, pattern: 'breath', breathSplit: 'long' }),   // shortest gaps (10 s)
    S({ minutes: 180, midBell: false }),
  ];
  for (const s of cases) {
    const q = buildQueue(s);
    assert.equal(q.sitStart, s.warm * 1000);
    const bellStarts = q.items.map((it, i) => (it.kind === 'bell' ? q.starts[i] : -1)).filter(x => x >= 0);
    const want = [0, ...bellTimes(s)].map(t => t + q.sitStart);
    assert.equal(bellStarts.length, want.length);
    bellStarts.forEach((b, i) => assert.ok(Math.abs(b - want[i]) <= 31.25, `bell ${i}: ${b} vs ${want[i]}`));
    // The end bells start when the sit ends, and are the last item.
    assert.equal(q.endIndex, q.items.length - 1);
    assert.ok(Math.abs(q.starts[q.endIndex] - (q.sitStart + s.minutes * 60000)) <= 31.25);
    // Each item starts where the one before ends.
    for (let i = 1; i < q.items.length; i++) assert.equal(q.starts[i], q.starts[i - 1] + itemMs(q.items[i - 1]));
  }
});

test('position from the player', () => {
  const q = buildQueue(S({ minutes: 20, warm: 30 }));
  assert.equal(positionOf(q, 0, 0), 0);
  assert.equal(positionOf(q, 1, 2.5), q.starts[1] + 2500);
  assert.equal(positionOf(q, 1, 9999), q.starts[1] + itemMs(q.items[1]));   // clamped to the item
  assert.equal(positionOf(q, q.items.length, 0), q.starts[q.endIndex]);
});

test('stage from elapsed time', () => {
  const s = S({ minutes: 45, pattern: 'metta' });
  assert.equal(stageAt(s, 0), 1);
  assert.equal(stageAt(s, 540000), 2);
  assert.equal(stageAt(s, 45 * 60000 - 1), 5);
});

test('settings from storage are checked', () => {
  assert.deepEqual(cleanSettings({ minutes: 999, warm: 7, pattern: 'nope', marks: [0, 5, 'x'] }),
    { ...DEFAULTS, marks: [5] });
});

test('stats: week and streak', () => {
  const now = new Date(2026, 11, 18, 9).getTime();
  const day = 864e5;
  const sits = [now - 1000, now - day, now - 2 * day, now - 4 * day, now - 9 * day]
    .map(start => ({ start, planned: 20, minutes: 20 }));
  assert.deepEqual(stats(sits, now), { week: 80, count: 4, streak: 3 });
});

test('sound files have the right length', () => {
  const header = 44;
  assert.equal(silenceWav(1000).length, header + 8000 * 2);
  assert.equal(bellWav([0], BELL_MS / 1000).length, header + 22050 * 9 * 2);
  const end = bellWav([0, 4, 8], END_MS / 1000);
  assert.equal(end.length, header + 22050 * 17 * 2);
  // loud near each strike, nearly silent at the very end
  const pcm = new Int16Array(end.buffer, header);
  const peak = (from: number, to: number) => Math.max(...pcm.slice(from * 22050, to * 22050).map(Math.abs));
  assert.ok(peak(0, 0.5) > 10000 && peak(4, 4.5) > 10000 && peak(8, 8.5) > 10000);
  assert.ok(peak(16.5, 17) < 300);
});

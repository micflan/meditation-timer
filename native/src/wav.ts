// Sound files made in code: the bell, and stretches of silence.
// No phone APIs here, so it can be tested on its own.

// Wrap 16-bit mono samples in a WAV file header.
export function wavBytes(samples: Int16Array, rate: number): Uint8Array {
  const data = samples.length * 2;
  const buf = new ArrayBuffer(44 + data);
  const v = new DataView(buf);
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + data, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);            // plain PCM
  v.setUint16(22, 1, true);            // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);     // bytes per second
  v.setUint16(32, 2, true);            // bytes per sample
  v.setUint16(34, 16, true);           // bits per sample
  str(36, 'data'); v.setUint32(40, data, true);
  new Int16Array(buf, 44).set(samples);  // WAV is little-endian, as are phones
  return new Uint8Array(buf);
}

// Silence at telephone quality: nothing to hear, so keep the file small
// (16 kB a second).
export function silenceWav(ms: number): Uint8Array {
  return wavBytes(new Int16Array(Math.round(ms * 8)), 8000);
}

// The bell, the same recipe as the web app: five tones at uneven ratios
// to a low G, each struck quickly and fading at its own speed.
// `strikes` are the seconds at which it's struck; `seconds` the file length.
const RATE = 22050;  // ample for the highest tone (about 1.7 kHz)
const PARTIALS: [number, number, number][] = [ // [ratio to base pitch, loudness, seconds to fade]
  [1, .5, 9], [2, .25, 6], [2.76, .18, 4], [5.4, .08, 2.5], [8.9, .04, 1.5],
];
export function bellWav(strikes: number[], seconds: number): Uint8Array {
  const base = 196;
  const out = new Float32Array(Math.round(seconds * RATE));
  for (const t0 of strikes) {
    for (const [ratio, vol, fade] of PARTIALS) {
      const w = 2 * Math.PI * base * ratio / RATE;
      const start = Math.round(t0 * RATE);
      const attack = 0.01 * RATE;                     // 10 ms strike
      const decay = (fade - 0.01) * RATE;
      const end = Math.min(out.length, start + Math.round(fade * RATE));
      for (let i = start; i < end; i++) {
        const n = i - start;
        // exponential rise from near-silence, then exponential fade back to it
        const g = n < attack ? 0.0001 * (vol / 0.0001) ** (n / attack)
                             : vol * (0.0001 / vol) ** ((n - attack) / decay);
        out[i] += g * Math.sin(w * n);
      }
    }
  }
  const pcm = new Int16Array(out.length);
  for (let i = 0; i < out.length; i++) pcm[i] = Math.round(Math.max(-1, Math.min(1, out[i] * 0.8)) * 32767);
  return wavBytes(pcm, RATE);
}

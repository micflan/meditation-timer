// The bell, synthesised with the Web Audio API, and the trick that lets it
// ring on an iPhone set to silent.
import {isIOS} from './util.js';

let audio = null; // created on the first Begin (browsers need a tap first)

// Make sure sound can play. Call from a tap.
export function wakeAudio() {
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  audio.resume?.();
}

// A real bell is a mix of tones at uneven ratios that fade at different
// speeds. Five sine waves imitate that.
export function bell(delay = 0) {
  if (!audio) return;
  const t0 = audio.currentTime + delay;
  const base = 196; // a low G
  // [ratio to the base pitch, loudness, seconds to fade]
  const partials = [
    [1, 0.5, 9],
    [2, 0.25, 6],
    [2.76, 0.18, 4],
    [5.4, 0.08, 2.5],
    [8.9, 0.04, 1.5]
  ];
  for (const [ratio, vol, fade] of partials) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = base * ratio;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); // quick strike
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + fade); // long fade
    osc.connect(gain).connect(audio.destination);
    osc.start(t0);
    osc.stop(t0 + fade);
  }
}

/* ---------- Ringing on silent (iPhone) ----------
   iOS mutes web sound when the phone is on silent, treating it like a game's
   sound effects. During a sit we tell iOS the bells are real audio, like a
   music player's, which plays on silent. Newer iOS has a setting for this; on
   older iOS, playing a silent sound through an <audio> player has the same
   effect. Side effect: starting a sit pauses other audio, such as a podcast. */

let silentPlayer = null;

export function ringOnSilent(on) {
  if (navigator.audioSession) {
    // Newer iOS (and other browsers that have it)
    try {
      navigator.audioSession.type = on ? 'playback' : 'auto';
    } catch {}
    return;
  }
  if (!isIOS) return; // only iOS needs the workaround
  if (on) {
    if (!silentPlayer) {
      silentPlayer = new Audio(silentWav());
      silentPlayer.loop = true;
      silentPlayer.setAttribute('playsinline', '');
    }
    silentPlayer.play().catch(() => {}); // must start from a tap, as Begin is
  } else {
    silentPlayer?.pause();
  }
}

// Half a second of silence as a WAV file, made here rather than downloaded.
function silentWav() {
  const n = 4000;
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const text = (offset, t) => [...t].forEach((c, i) => v.setUint8(offset + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); // format chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, 8000, true); // samples per second
  v.setUint32(28, 8000, true); // bytes per second
  v.setUint16(32, 1, true); // bytes per sample
  v.setUint16(34, 8, true); // bits per sample
  text(36, 'data');
  v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128); // 128 = silence in 8-bit sound
  return URL.createObjectURL(new Blob([buf], {type: 'audio/wav'}));
}

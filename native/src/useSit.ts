// Running a sit. The phone's audio player does the timekeeping: the whole
// sit is one queue of sound files (see buildQueue in sit.ts), so bells ring
// on time with the screen locked, whether or not this code is running.
// This hook starts and stops the queue and reads back where it has got to.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  AudioPlaylist, AudioPlaylistStatus, createAudioPlaylist, setAudioModeAsync, setIsAudioActiveAsync,
} from 'expo-audio';
import { buildQueue, positionOf, Queue, Settings, Sit, stageName, PATTERNS } from './sit';
import { uriFor } from './audioFiles';

export type Status = 'idle' | 'running' | 'paused' | 'done';

type Current = {
  playlist: AudioPlaylist;
  stop: () => void;          // removes the status listener
  queue: Queue;
  settings: Settings;
  beganAt: number;           // when Begin was pressed (ms since 1970)
  sawPlaying: boolean;       // has sound actually started?
  completed: boolean;
  label: string;             // what the lock screen shows
};

export function useSit(onLog: (sit: Sit) => void) {
  const [status, setStatusState] = useState<Status>('idle');
  const [position, setPosition] = useState(0);   // ms from pressing Begin
  const [queue, setQueue] = useState<Queue | null>(null);
  const cur = useRef<Current | null>(null);
  const statusRef = useRef<Status>('idle');
  const setStatus = (s: Status) => { statusRef.current = s; setStatusState(s); };
  const logRef = useRef(onLog);
  logRef.current = onLog;

  // Stop the sound and let other apps' audio carry on.
  const release = useCallback(() => {
    const c = cur.current;
    if (!c) return;
    cur.current = null;
    c.stop();
    try { c.playlist.pause(); c.playlist.clearLockScreenControls(); c.playlist.destroy(); } catch {}
    setIsAudioActiveAsync(false).catch(() => {});
  }, []);

  // Called with every update from the player (four times a second while
  // playing), and when the app comes back to the screen.
  const onUpdate = useCallback((c: Current, st: AudioPlaylistStatus) => {
    if (cur.current !== c) return;
    const pos = positionOf(c.queue, st.currentIndex, st.currentTime);
    setPosition(pos);
    if (st.playing) c.sawPlaying = true;

    // Reaching the three end bells completes the sit.
    if (!c.completed && st.currentIndex >= c.queue.endIndex) {
      c.completed = true;
      setStatus('done');
      logRef.current({
        start: c.beganAt + c.settings.warm * 1000,
        planned: c.settings.minutes, minutes: c.settings.minutes,
      });
    }
    if (c.completed) {
      if (st.didJustFinish || !st.playing) release();   // end bells have faded
      return;
    }
    // Paused or resumed from outside the app: the lock screen controls,
    // or a phone call interrupting.
    if (c.sawPlaying && !st.playing && statusRef.current === 'running') setStatus('paused');
    if (st.playing && statusRef.current === 'paused') setStatus('running');

    // Lock screen: show the stage, or "Settling in" during warm-up.
    const label = pos < c.queue.sitStart ? 'Settling in'
      : stageName(c.settings, pos - c.queue.sitStart) || 'Sitting';
    if (label !== c.label) {
      c.label = label;
      try { c.playlist.updateLockScreenMetadata({ title: 'Just Bells', artist: label }); } catch {}
    }
  }, [release]);

  const begin = useCallback(async (settings: Settings) => {
    release();
    const q = buildQueue(settings);
    // Bells ring with the phone on silent, keep going in the background,
    // and pause other audio (a podcast, say) for the length of the sit.
    await setIsAudioActiveAsync(true);
    await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
    const playlist = createAudioPlaylist({ sources: q.items.map(uriFor), updateInterval: 250 });
    const c: Current = {
      playlist, queue: q, settings, beganAt: Date.now(),
      sawPlaying: false, completed: false, label: '', stop: () => {},
    };
    const sub = playlist.addListener('playlistStatusUpdate', st => onUpdate(c, st));
    c.stop = () => sub.remove();
    cur.current = c;
    // Lock screen and notification: play/pause only, no scrubber (each
    // sound file is only part of the sit, so its progress bar would mislead).
    const first = settings.warm > 0 ? 'Settling in'
      : PATTERNS[settings.pattern].stages?.[0] ?? 'Sitting';
    c.label = first;
    playlist.setActiveForLockScreen(true, { title: 'Just Bells', artist: first }, {
      showSeekForward: false, showSeekBackward: false, showNextTrack: false, showPreviousTrack: false,
      isLiveStream: true,
    });
    setQueue(q);
    setPosition(0);
    setStatus('running');
    playlist.play();
  }, [onUpdate, release]);

  const pause = useCallback(() => {
    cur.current?.playlist.pause();
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    cur.current?.playlist.play();
    setStatus('running');
  }, []);

  // End early: log it if at least a minute of the sit proper was sat.
  const end = useCallback(() => {
    const c = cur.current;
    if (c && !c.completed) {
      const sat = Math.round((position - c.queue.sitStart) / 60000);
      if (sat >= 1) logRef.current({ start: c.beganAt + c.settings.warm * 1000, planned: c.settings.minutes, minutes: sat });
    }
    release();
    setStatus('idle');
  }, [position, release]);

  // Back on screen: catch up with whatever happened while the app was away.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      const c = cur.current;
      if (s === 'active' && c) onUpdate(c, c.playlist.currentStatus);
    });
    return () => { sub.remove(); release(); };
  }, [onUpdate, release]);

  // A finished sit goes back to "Ready" when settings change (see App).
  const reset = useCallback(() => { if (statusRef.current === 'done') setStatus('idle'); }, []);

  return { status, position, queue, begin, pause, resume, end, reset };
}

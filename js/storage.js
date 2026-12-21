// Everything Just Bells keeps on this device, in the browser's localStorage.
// Reading and writing never throw: in private browsing, or with the storage
// full, nothing is kept and the app carries on.

export const KEYS = {
  settings: 'medSettings', // the chosen length, warm-up and bells
  sits: 'medSits', // the log
  installDismissed: 'mbInstallDismissed', // '1' once "Not now" was tapped on the install guide
  settingsVisits: 'mbSettingsVisits', // times the settings were scrolled to (counted up to 2)
  sitsOpened: 'mbSitsOpened', // times Your sits was opened (counted up to 2)
  statsHidden: 'mbStatsHidden', // '1' if Display stats was turned off
  statsUnrecorded: 'mbStatsUnrecorded' // '1' if Record stats was turned off: sits aren't logged
};

export function readJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

// Returns false if it couldn't be saved.
export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// On/off values are kept as '1' or '0'.
export function readFlag(key) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function writeFlag(key, on) {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {}
}

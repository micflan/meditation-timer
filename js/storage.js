// Everything the app keeps on this device, in the browser's localStorage.
// Reading and writing never throw: in private browsing, or with the storage
// full, nothing is kept and the app carries on.
//
// Other apps may share this site (each in a folder of its own), and with it
// the site's storage, offline copies and service workers. So everything this
// app keeps is named with its own prefix, and it only ever clears its own.

export const APP = 'meditation'; // the prefix; also starts the offline copy's name (keep in step with sw.js)

const key = name => APP + '.' + name;

export const KEYS = {
  settings: key('settings'), // the chosen length, warm-up and bells
  sits: key('sits'), // the log
  installDismissed: key('installDismissed'), // '1' once "Not now" was tapped on the install guide
  settingsVisits: key('settingsVisits'), // times the settings were scrolled to (counted up to 2)
  statsHidden: key('statsHidden'), // '1' if Display mini-stats was turned off
  statsUnrecorded: key('statsUnrecorded') // '1' if Record stats was turned off: sits aren't logged
};

// Removes everything this app keeps: its stored values, its offline copies,
// and its service worker (the one for this folder). Other apps' are left.
export async function clearOwnData() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(APP + '.')) localStorage.removeItem(k);
  } catch {}
  if ('caches' in window)
    for (const name of await caches.keys()) if (name.startsWith(APP + '-v')) await caches.delete(name);
  if (navigator.serviceWorker) {
    const here = new URL('./', location.href).href; // this app's folder: its worker's scope
    for (const reg of await navigator.serviceWorker.getRegistrations()) if (reg.scope === here) await reg.unregister();
  }
}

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

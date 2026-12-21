// Working offline, and updates. The service worker (sw.js) keeps a copy of
// the app on the device. A new version downloads in the background and
// waits; the app then offers Reload, never in the middle of a sit.
import {$} from './util.js';
import {isBusy} from './state.js';
import {VERSION} from './version.js';
import {APP} from './storage.js';

let waiting = null; // the downloaded new version, if any
let dismissed = false; // "Not now" tapped: ask again next launch
let reloading = false; // only reload when the person asked to

// Show or hide the "New version available" bar.
export function showUpdate() {
  const show = !!waiting && !dismissed && !isBusy();
  const bar = $('update');
  if (bar.classList.contains('show') === show) return;
  bar.classList.toggle('show', show);
  bar.inert = !show;
}

export function setupUpdates() {
  $('version').textContent = VERSION;

  $('reload').addEventListener('click', () => {
    reloading = true;
    waiting?.postMessage('skipWaiting'); // the new version takes over (see controllerchange below)
  });
  $('later').addEventListener('click', () => {
    dismissed = true;
    showUpdate();
  });

  if (!('serviceWorker' in navigator)) return;

  // When developing on this computer, run without the service worker, so every
  // reload gets the files as they are on disk. Remove this app's worker and
  // saved copy left over from earlier visits (its stored values stay).
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    const here = new URL('./', location.href).href;
    navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.scope === here && r.unregister()));
    caches.keys().then(keys => keys.forEach(k => k.startsWith(APP + '-v') && caches.delete(k)));
    return;
  }

  // Once the new version has taken over, load the page again from it.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) location.reload();
  });

  navigator.serviceWorker
    .register('sw.js')
    .then(reg => {
      const found = sw => {
        waiting = sw;
        showUpdate();
      };
      // Only offer an update if an older version is already running this page
      // (on first install there is nothing to update).
      if (reg.waiting && navigator.serviceWorker.controller) found(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        sw?.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) found(sw);
        });
      });
      // Look for a new version now, whenever the app comes back on screen,
      // and every hour while it stays open.
      const check = () => reg.update().catch(() => {});
      check();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      setInterval(check, 3600000);
    })
    .catch(() => {});
}

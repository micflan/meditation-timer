// Service worker: keeps a copy of the app on the phone so it opens offline,
// and fetches new versions in the background.
//
// When you change any file, raise the version number below. The app notices
// the changed sw.js, this worker downloads the new files, then waits. The app
// shows "New version available"; tapping Reload tells it to take over.
const CACHE = 'just-bells-v82'; // keep in step with VERSION in js/version.js

// Every file the app needs. A file missing here won't be there offline, so
// add any new file to this list.
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'favicon.svg',
  'favicon-32.png',

  'css/base.css',
  'css/timer.css',
  'css/settings.css',
  'css/stats.css',
  'css/views.css',
  'css/overlays.css',

  'js/main.js',
  'js/backup.js',
  'js/bell.js',
  'js/charts.js',
  'js/controls.js',
  'js/install.js',
  'js/log.js',
  'js/render.js',
  'js/scroll.js',
  'js/sitting.js',
  'js/state.js',
  'js/statsStrip.js',
  'js/storage.js',
  'js/timer.js',
  'js/updates.js',
  'js/util.js',
  'js/version.js',
  'js/views.js'
];

// Install: save every file. cache: 'reload' skips the browser's own cache,
// so we never store an out-of-date copy of a file.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))));
  // No skipWaiting() here: a new version waits until the person taps Reload.
});

// The app asks the waiting version to take over (after Reload is tapped).
self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

// New version takes over: delete older copies.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// Every request: answer from the saved copy, falling back to the network.
self.addEventListener('fetch', e => {
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request)));
});

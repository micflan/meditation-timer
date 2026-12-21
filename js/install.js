// Installing to the Home Screen. In a browser (not the installed app) the
// steps for the device come up over the whole screen a moment after opening,
// until "Not now" is tapped. How to install, below the settings, shows them
// again.
import {$, isIOS, isAndroid} from './util.js';
import {KEYS, readFlag, writeFlag} from './storage.js';

export const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const shareIcon =
  '<svg class="ico" viewBox="0 0 20 20" aria-label="Share"><path d="M10 2v11M6 6l4-4 4 4M5 9H4v9h12V9h-1"/></svg>';

// The steps for this kind of device.
function installSteps() {
  if (isIOS) {
    return [
      `Tap the Share button ${shareIcon}. In Safari it's in the toolbar, or under the <b>···</b> menu.`,
      'Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.',
      'Open Just a timer from your Home Screen.'
    ];
  }
  if (isAndroid) {
    return [
      'Tap <b>Install</b> below, or open the browser menu <b>⋮</b> and choose <b>Install app</b> or <b>Add to Home screen</b>.',
      'Open Just a timer from your Home Screen.'
    ];
  }
  return [
    'In Chrome or Edge, use the install button at the right of the address bar.',
    'In Safari on a Mac, choose <b>File › Add to Dock</b>.',
    'On a phone, open this page in its browser to add it to your Home Screen.'
  ];
}

export function setupInstall() {
  fitFirstScreen();
  addEventListener('resize', fitFirstScreen);

  $('installSteps').innerHTML = installSteps() // fixed text, written here
    .map(t => `<li>${t}</li>`)
    .join('');
  $('installShow').hidden = installed; // How to install: only until it's installed
  showInstall(false);
  if (!installed && !readFlag(KEYS.installDismissed)) setTimeout(() => showInstall(true), 800); // a moment after opening

  $('installLater').addEventListener('click', dismissInstall);
  $('installShow').addEventListener('click', () => showInstall(true, $('installShow')));
  addEventListener('appinstalled', () => showInstall(false));
  addEventListener('keydown', e => {
    if (e.key === 'Escape') showInstall(false);
  });
  offerInstallButton();
}

let openedFrom = null; // How to install, if that opened the guide

// Fades in over the whole screen (like Clear all data?), with the page behind
// it out of reach; on closing, focus goes back to How to install if that
// opened it.
function showInstall(on, from = null) {
  const guide = $('install');
  if (on === guide.classList.contains('open')) return;
  guide.classList.toggle('open', on);
  guide.inert = !on;
  document.body.classList.toggle('asking', on);
  for (const el of document.querySelectorAll('header, main, footer')) el.inert = on;
  if (on) {
    openedFrom = from;
    guide.focus({preventScroll: true});
  } else {
    if (guide.contains(document.activeElement)) document.activeElement.blur();
    openedFrom?.focus({preventScroll: true});
    openedFrom = null;
  }
}

function dismissInstall() {
  writeFlag(KEYS.installDismissed, true);
  showInstall(false);
}

// In the Home Screen app, iOS measures 100svh without the status bar, though
// the page is drawn under it, so the first screen came up short and the
// settings peeked in at the bottom. A fixed, full-height element measures the
// real screen. (In a browser, 100svh is right, and its toolbars would make
// this measurement jump about as they come and go.)
function fitFirstScreen() {
  if (installed) document.documentElement.style.setProperty('--screen', $('screenProbe').offsetHeight + 'px');
}

// Chrome on Android (and desktop) can install directly: keep its offer for
// the guide's Install button.
function offerInstallButton() {
  let offer = null;
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    offer = e;
    $('installBtn').hidden = false;
  });
  $('installBtn').addEventListener('click', async () => {
    if (!offer) return;
    offer.prompt();
    await offer.userChoice.catch(() => {});
    offer = null;
    $('installBtn').hidden = true;
  });
}

// Installing to the Home Screen. In a browser (not the installed app) a
// sheet with steps for the device slides up a moment after opening, until
// "Not now" is tapped. How to install, below the settings, shows it again.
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
  $('installShow').addEventListener('click', () => showInstall(true));
  addEventListener('appinstalled', () => showInstall(false));
  swipeToDismiss($('install'));
  offerInstallButton();
}

function showInstall(on) {
  $('install').classList.toggle('show', on); // slides up (or down)
  $('install').inert = !on;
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

// Swipe down to close: the sheet follows the finger; a long or quick
// downward swipe closes it (like Not now), a short one springs back.
function swipeToDismiss(sheet) {
  let startY = 0;
  let startT = 0;
  let dy = 0;
  let dragging = false;

  sheet.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || !sheet.classList.contains('show')) return;
    dragging = true;
    startY = e.clientY;
    startT = e.timeStamp;
    dy = 0;
    sheet.setPointerCapture(e.pointerId);
    sheet.style.transition = 'none'; // follow the finger exactly
  });

  sheet.addEventListener('pointermove', e => {
    if (!dragging) return;
    dy = e.clientY - startY;
    // Downward moves 1:1; upward only a little, so it feels attached.
    sheet.style.transform = `translateY(${dy > 0 ? dy : dy / 5}px)`;
  });

  const release = e => {
    if (!dragging) return;
    dragging = false;
    const speed = dy / Math.max(1, e.timeStamp - startT); // pixels per millisecond
    if (dy > sheet.offsetHeight / 3 || (dy > 30 && speed > 0.5)) {
      sheet.style.transition = sheet.style.transform = ''; // slide the rest of the way down
      dismissInstall();
    } else {
      sheet.style.transition = 'transform .3s cubic-bezier(.2,.7,.2,1)';
      sheet.style.transform = ''; // spring back
      setTimeout(() => (sheet.style.transition = ''), 300);
    }
  };
  sheet.addEventListener('pointerup', release);
  sheet.addEventListener('pointercancel', release);
}

// Chrome on Android (and desktop) can install directly: keep its offer for
// the sheet's Install button.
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

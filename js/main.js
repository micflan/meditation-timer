// Just a simple meditation timer starts here. Each part of the app sets up its own piece of the
// page; this is the order they run in when the app opens.
//
//   state.js      settings, timer state, stages and bell times (no page code)
//   storage.js    what's kept on the device
//   bell.js       the bell sound, and ringing on silent
//   timer.js      Begin, Pause, End, and ringing the bells on time
//   render.js     drawing the ring and the settings from the state
//   controls.js   the settings below the timer
//   sitting.js    the dark, centred screen during a sit
//   scroll.js     gliding between the timer, the settings and back
//   log.js        the log of sits, Your sits, Clear log
//   charts.js     the two charts in Your sits
//   views.js      opening and closing Your sits
//   backup.js     export and import, below the settings
//   options.js    Display, Record and View stats, and Clear all data
//   install.js    the install guide
//   updates.js    offline support and "New version available"
import {loadSettings} from './state.js';
import {loadLog, setupLog, renderLog} from './log.js';
import {render} from './render.js';
import {setupTimer} from './timer.js';
import {setupControls} from './controls.js';
import {setupSitting} from './sitting.js';
import {setupScroll} from './scroll.js';
import {setupViews} from './views.js';
import {setupBackup} from './backup.js';
import {setupInstall} from './install.js';
import {setupUpdates} from './updates.js';
import {setupOptions} from './options.js';

loadSettings();
loadLog();

setupTimer();
setupSitting();
setupControls();
setupScroll();
setupLog();
setupViews();
setupBackup();
setupOptions();
setupUpdates();
setupInstall();

render();
renderLog();

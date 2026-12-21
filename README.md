# Just a simple

*meditation timer*

(Called **Just a timer** on the Home Screen. It was first called Just Bells.)

A quiet meditation timer that runs in the browser and installs to your phone's Home Screen like an app. No accounts, no tracking, no ads: your log stays on your device.

**Open it:** https://justasimplething.com/meditation-timer/

![App icon](icon-180.png)

## Features

- **Any length**: presets from 10 to 60 minutes, or your own.
- **Warm up**: optional settling time (15 seconds to 5 minutes) before the first bell.
- **Bells**: a bell to begin, three to end, and in between:
  - **Mindfulness of Breathing**: four stages, equal or with the last two twice as long.
  - **Metta Bhavana**: five equal stages.
  - **Your own bells** at any minutes you choose, plus an optional halfway bell.
  - Before you begin, the dial shows which meditation is chosen; during the sit, the current stage and its name.
- **Rings on silent**: on iPhone the bells sound even with the silent switch on (starting a sit pauses other audio, such as a podcast).
- **A clear dial**: a ring that empties clockwise, with a dot for each bell and a larger dot that travels with the time.
- **One calm screen**: the timer and Begin fill the first screen; the settings sit below it, and below them your data and the app's details. The down chevron at the bottom of the first screen scrolls to the settings (until you've been down there twice, it nudges gently when the app opens), and shows only while the page is at the top. The chevron under the settings points up (back to the timer) as it comes into view, turns down to your data after half a second, and up again 2 seconds later; **With metta** at the foot of the page goes back to the timer too (its heart turns into a Dharma wheel for a moment). The page settles on a section after each swipe or scroll. Picking a meditation brings its own options into view.
- **Sitting mode**: while you sit, everything but the timer fades away and the screen goes black. Tap anywhere but the buttons to dim the timer too: 50%, 75%, fully dark, then back (a row of dots at the bottom shows the current level). When it's fully dark, a tap on a button only brings the light back.
- **Your stats at a glance**: under the name, a quiet line with your minutes and sits in the last 7 days and your day streak. Tap it for Your sits (a moment after the app opens it dips once, as if tapped, to show it can be). **Display mini-stats**, below the settings, turns the line off. **Record stats** turns off logging altogether: View stats and Your sits then say “(paused)”, and Display mini-stats is off and greyed out until recording is back on. **View stats**, below the settings, opens Your sits too.
- **Your sits**: tap the line under the name for the full view: total, average and longest sit, current and longest streak, days sat, minutes each week (12 weeks), a calendar of the days you sat (20 weeks), and every sit, each removable. Close it with the X at the top right, or pull down from the top.
  - **Clear log** asks first, and offers Undo until you close the view.
- **Below the settings**, two sections that fold open (one at a time), then the app's details:
  - **Stats**: **View stats**, **Record stats** and **Display mini-stats**.
  - **Your data**: **Export** a backup file with everything the app keeps (settings, whether stats are shown and recorded, and the whole log), and **Import** it again on another device: its settings replace the ones there, and its sits are added. Import also reads older log-only backups, and Insight Timer's session export (Settings › Features & Preferences › Session › Export Log), keeping its Meditation sessions. Sits already in the log are skipped.
  - **Clear all data**, also in Your data, deletes your settings, every sit, the offline files and the service worker, then reloads. It only touches this app's own: anything else on the same site is left alone. It asks over the whole screen (kept above the keyboard on a phone), and you type **delete** to confirm (already filled in when running on your own computer or local network: localhost, a .local name or a private address).
  - Always shown: **How to install** (until it's installed), a link to this repository, **Buddhism in Dublin** (the Dublin Buddhist Centre), and the version.
- **On a computer** the app shows in a phone-sized frame in the middle of the window, laid out just as on a phone.
- **Works offline** once installed, and offers a one-tap reload when a new version is out (never during a sit).

## Install

- **iPhone / iPad:** open the link in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open the link in Chrome and tap **Install**, or choose **Add to Home screen** from the ⋮ menu.

The page shows these steps itself on a first visit, and, until it’s installed, from **How to install** below the settings.

**Keep the app open while you sit.** The app asks the phone to keep the screen on during a sit (on iPhone this works in the Home Screen app from iOS 18.4). If you lock the phone or switch apps, the phone pauses the app and the bells wait until you come back.

## Privacy

Everything stays on your device. The log is saved in the app's own storage on your phone and is never sent anywhere. There is no server beyond GitHub Pages serving the files, and no analytics.

Installed apps keep their own storage, separate from the browser's. Use **Export** below the settings to back up your sits and settings, or to move them to another device.

## How it's built

Plain HTML, CSS and JavaScript, with no frameworks, no dependencies and no build step: the files in this folder are the app, exactly as the browser loads them.

| File | What it does |
| --- | --- |
| `index.html` | The page's layout. |
| `css/` | Styles, one file per part of the page: `base` (colours, type, shared controls), `timer`, `settings` (and the section below it), `stats` (the line under the heading), `views` (Your sits), `overlays` (install guide, update bar), `frame` (the phone-sized frame on a computer). They load in that order. |
| `js/` | The script, as JavaScript modules. `main.js` starts the app and lists what each of the others does. |
| `sw.js` | Service worker: keeps an offline copy and fetches new versions. |
| `manifest.webmanifest` | App name, icons and colours for installing. |
| `icon.svg`, `icon-*.png` | The app icon: `icon.svg` is the master; `icon-512/192/180.png` are it rendered at those sizes (with any SVG renderer, such as resvg, Inkscape or rsvg-convert) for the manifest and iPhone. |
| `favicon.svg`, `favicon-32.png` | The browser tab icon, and the same as a PNG for browsers without SVG icons. |

The bell sound is synthesised with the Web Audio API, so there are no audio files.

Code style is set in `.prettierrc.json`; to tidy the files, run `npx prettier --write "js/*.js" "css/*.css"`.

### Releasing a new version

1. Raise `VERSION` in `js/version.js` and the number in `CACHE` in `sw.js`, keeping them the same.
2. If you added a file, add it to `FILES` in `sw.js`, or it won't be there offline.
3. Push to `main`. GitHub Pages publishes it, and open copies of the app offer **Reload**.

To try it locally, serve the folder over HTTP (for example `python3 -m http.server`) and open `http://localhost:8000`. Opening `index.html` straight from the disk won't work, as browsers only load modules over HTTP.

## Licence

[MIT](LICENSE)

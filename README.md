# Just Bells

*meditation timer*

A quiet meditation timer that runs in the browser and installs to your phone's Home Screen like an app. No accounts, no tracking, no ads: your log stays on your device.

**Open it:** https://micflan.github.io/more-bells/

![Just Bells icon](icon-180.png)

## Features

- **Any length**: presets from 15 to 60 minutes, or your own.
- **Warm up**: optional settling time (15 seconds to 5 minutes) before the first bell.
- **Bells**: a bell to begin, three to end, and in between:
  - **Your own bells** at any minutes you choose, plus an optional halfway bell.
  - **Metta Bhavana**: five equal stages.
  - **Mindfulness of Breathing**: four stages, equal or with the last two twice as long.
  - Preset sits show the current stage and its name.
- **A clear dial**: a ring that empties clockwise, with a dot for each bell and a larger dot that travels with the time.
- **Sitting mode**: while you sit, everything but the timer fades away and the screen goes black. Tap anywhere but the buttons to dim the timer too: 50%, 75%, fully dark, then back. When it’s fully dark, a tap on a button only brings the light back.
- **Your sits**: tap the chevron by the name for the last 7 days and your streak; tap that panel for everything: total and average time, longest sit and streak, minutes each week, a calendar of the days you sat, the full list, export and import as a JSON file (Import also reads Insight Timer's session export, keeping its Meditation sessions), and Clear log (asks first, with Undo).
- **Works offline** once installed, and offers a one-tap reload when a new version is out.

## Install

- **iPhone / iPad:** open the link in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open the link in Chrome and tap **Install**, or choose **Add to Home screen** from the ⋮ menu.

The page shows these steps itself on a first visit.

**Keep the app open while you sit.** The app asks the phone to keep the screen on during a sit (on iPhone this works in the Home Screen app from iOS 18.4). If you lock the phone or switch apps, the phone pauses the app and the bells wait until you come back.

## Privacy

Everything stays on your device. The log is saved in the app's own storage on your phone and is never sent anywhere. There is no server beyond GitHub Pages serving the files, and no analytics.

Installed apps keep their own storage, separate from the browser's. Use **Export log** to back up your sits, or to move them to another device.

## How it's built

Plain HTML, CSS and JavaScript, with no frameworks and no build step.

| File | What it does |
| --- | --- |
| `index.html` | The whole app: layout, styles and script, in commented sections. |
| `sw.js` | Service worker: keeps an offline copy and fetches new versions. |
| `manifest.webmanifest` | App name, icons and colours for installing. |
| `icon-*.png` | App icons. |

The bell sound is synthesised with the Web Audio API, so there are no audio files.

### Releasing a new version

1. Raise `VERSION` in `index.html` and the number in `CACHE` in `sw.js`, keeping them the same.
2. Push to `main`. GitHub Pages publishes it, and open copies of the app offer **Reload**.

To try it locally, serve the folder over HTTP (for example `python3 -m http.server`) and open `http://localhost:8000`.

## Licence

[MIT](LICENSE)

# Just Bells for iPhone and Android

The same timer as the web app, as a native app built with [Expo](https://expo.dev) (React Native). The main difference: **the bells ring on time with the screen locked**, which a web app can't promise.

## How the bells keep time

A web app counts the time itself and has to stay awake to ring each bell. When the phone locks, the browser pauses it and the bells wait.

This app hands the whole sit to the phone's audio player as one queue of sound files, made when you press Begin:

```
[warm-up silence] bell · silence · bell · silence · … · three end bells
```

The player is built for music, so it plays on with the screen locked, on silent, and in the background, and the bells land at their places in the queue. The app's own code doesn't need to run during the sit; when you come back to it, it reads where the player has got to and draws the ring.

- **Silence** is made from a few files whose lengths are powers of two (1/16 s up to 256 s). Any gap is a handful of them, so the files are made once and reused (about 8 MB at most, in the app's cache).
- **The bell** uses the web app's recipe: five tones fading at their own speeds. It's made in code, saved once as a sound file, and played like any other file.
- **Pause** pauses the player, so the bells wait with it. A phone call, or the pause button on the lock screen, does the same, and the app shows Paused.
- **Lock screen:** while you sit, the lock screen (and on Android, a notification) shows Just Bells, the current stage, and a play/pause button. Android needs this notification to let audio run in the background for more than a few minutes.

## Files

| File | What it does |
| --- | --- |
| `App.tsx` | The screen: ring, settings, log, and sitting mode |
| `src/sit.ts` | Timing rules ported from the web app, and the sound queue (`buildQueue`) |
| `src/useSit.ts` | Starts, pauses and ends a sit with expo-audio's playlist, and tracks its progress |
| `src/wav.ts` | Makes the bell and silence as WAV sound files |
| `src/audioFiles.ts` | Saves those files in the cache (`audioFiles.web.ts`: in memory, for the browser preview) |
| `src/storage.ts` | Settings, log, export and import (same backup format as the web app) |
| `src/Dial.tsx` | The ring |
| `test/sit.test.ts` | Tests for the timing, the queue and the sound files |
| `app.json` | App name, identifiers, icons, and background audio |
| `eas.json` | Build settings for Expo's build service |

## Working on it

You need [Node.js](https://nodejs.org) on a computer.

```sh
cd native
npm install
npm test               # timing and sound tests
npx tsc --noEmit       # type check
npx expo start --web   # quick look in a browser (sound plays, but no lock-screen behaviour)
```

To try it on a phone, make a build with Expo's build service (below). The Expo Go app won't do, because it can't play audio in the background.

## Building and publishing

Builds run on Expo's servers (EAS), so you don't need a Mac or Android Studio. You need a free [Expo account](https://expo.dev/signup). Then:

```sh
npm install -g eas-cli
eas login
eas init                                     # links the project to your account (once)

# Test builds, installed straight onto your own phones
eas build --profile preview --platform android   # gives an .apk to install
eas device:create                                # iPhone: register it first (needs an Apple Developer account)
eas build --profile preview --platform ios

# Store builds, and sending them to the stores
eas build --profile production --platform all
eas submit --platform ios       # App Store Connect, then TestFlight / review
eas submit --platform android   # Google Play Console
```

- **Apple:** an [Apple Developer Program](https://developer.apple.com/programs/) membership is required even for test builds on your own iPhone (US$99 a year).
- **Google:** a [Play Console](https://play.google.com/console/signup) account costs a one-off US$25. New personal accounts must run a closed test with testers for 14 days before going public.
- **Both stores** ask for a privacy policy URL. The app collects nothing, so a short page saying so is enough.
- **App identifier:** `com.mfgfmc.dharma.justbells` in `app.json`. It can't change once the app is in a store.
- **Version:** raise `version` in `app.json` for each release. Build numbers go up by themselves.

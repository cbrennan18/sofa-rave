# Sofa Rave

A Windows 11 desktop app (Electron) that listens to the PC's sound output and draws
visuals to it, in the spirit of Windows Media Player, iTunes and Winamp. It runs on a
home media PC: viewed on a TV from across the room, often with no keyboard.
Developed on a Mac, tested on that PC. Spec: `design/visualiser-stage-1.md` (git-ignored).

## Hard rules

1. Offline at runtime. No network requests, sign-in, telemetry, updater, remote fonts
   or CDN files. Everything ships in the app.
2. No Spotify API. Audio comes from Windows system loopback only.
3. Audio is never recorded, saved or played back. Analyse and discard.
   (File mode plays the file the user opened; loopback is never connected to the speakers.)
4. Original look. No Microsoft, Apple or Winamp names, graphics or skins.
5. No code copied from MDropDX12 (non-commercial licence). Butterchurn is fine with credit.

## Stage 1 sessions

- 1a: window, security and offline rules, audio module with tests, file mode,
  Windows loopback, debug overlay, placeholder bars, .exe build in GitHub Actions
- 1b: Ribbons and Butterchurn
- 1c: TV mode, silence handling, performance

## Stack

Electron, plain JavaScript (ES modules, no React, no bundler), WebGL 2 or canvas,
electron-builder, Node's built-in test runner. Keep it small: this is a simple app.
Pin exact versions and commit the lockfile.

## Commands (once 1a is built)

- `npm run dev`: run on the Mac
- `npm test`: unit tests
- `npm run dev -- --tv`: TV mode. `SOFA_SILENCE_SECONDS=20` shortens the silence fade

## Git

Never commit or push; I do that.

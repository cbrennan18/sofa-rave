# Sofa Rave

An offline music visualiser (Electron) for a Windows 11 laptop wired to a TV. It draws to the
PC's sound output, or to an audio file you open. Viewed from across the room, often with no
keyboard. Developed on a Mac, tested on that PC. The site in `site/` runs Ribbons in the
browser and links to the download. Plan and stages: `design/sofa-rave-plan.md` (git-ignored).
The feel is soothing: few colours at once, close together, changing slowly. No flashing,
spinning or jumps in our own visuals.

Ribbons is the default visual. The Marina (`src/visuals/marina/`) is a steady ride whose pace never changes.
Music moves things gently where they stand, in time, never as a wave down the path. It is painted
in code, with no image files.

## Hard rules

1. The app is offline at runtime: no network requests, sign-in, telemetry, updater, remote
   fonts or CDN files. Everything ships in it. Umami analytics is for the site only.
2. No Spotify API. Sound comes from Windows system loopback, track info from the OS.
3. Audio is never recorded, saved or uploaded. Loopback never reaches the speakers.
4. Original look. No Microsoft, Apple or Winamp graphics or skins, and no names in the app.
   Naming them in a sentence of site copy is fine.
5. No code copied from MDropDX12 (non-commercial licence). Butterchurn is fine with credit.
6. Render at 1080p at most.

## Stack

Electron, plain JavaScript (ES modules, no React, no bundler), WebGL 2 or canvas,
electron-builder, Node's built-in test runner. No runtime dependencies. Pin versions, commit
the lockfile. Cut before adding; keep test lists short.

The site uses the app's `analysis.js`, `palette.js` and `visuals/ribbons.js`, copied at build
time by `scripts/site.js`. No forked copies. Use relative paths: it is served at `/sofa-rave/`.

## Commands

- `npm run dev`: run on the Mac
- `npm run dev -- --tv`: TV mode. `SOFA_SILENCE_SECONDS=20` shortens the silence fade
- `npm test`: unit tests
- `npm run site`: build the site and serve it locally
- `npm run judge`, then `npm run presets`: choose which presets ship

Pushing `main` publishes the site; pushing a `v*` tag releases the .exe. Never commit or push; I do that.
Never add a Co-Authored-By line to commit messages.

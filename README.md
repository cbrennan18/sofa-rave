# Sofa Rave

An offline music visualiser for a Windows 11 media PC. It draws to whatever the PC is playing,
or to an audio file you open. Nothing is recorded or sent anywhere.

There are two visuals: Ribbons, and Butterchurn with 29 MilkDrop presets (see
[CREDITS.md](CREDITS.md)).

**Warning:** this app shows flashing images and fast-moving patterns, which can trigger
seizures in people with photosensitive epilepsy. Stop if anyone feels unwell.

## Using it

- **Listen to this PC** (Windows only), then play music in any app.
- **Open a file**, or drop one on the window.

| Key | Action |
|---|---|
| F or double-click | Fullscreen |
| Esc | Leave fullscreen |
| D | Debug overlay |
| V, Up or Down | Switch visual |
| N or Right | Next preset |
| Left | Previous preset |

Butterchurn changes preset every 30 seconds. On the start screen, Up and Down move between
the buttons.

## Getting the Windows .exe

Each push builds it in GitHub Actions. Download the `SofaRave-windows` artifact from the run,
unzip it and run the .exe. Nothing needs installing.

The .exe is not code-signed, so SmartScreen may warn you: choose **More info**, then **Run anyway**.

## Optional firewall block

The app blocks its own network access. To have Windows block it too, start the app once, then add
an outbound block rule for `%TEMP%\SofaRave\Sofa Rave.exe` in Windows Defender Firewall with
Advanced Security. The portable .exe runs from that folder.

## Developing

Needs Node 22.12 or later.

    npm ci
    npm run dev
    npm test

The first `npm run dev` downloads Electron.

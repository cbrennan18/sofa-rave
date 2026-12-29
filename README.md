# Sofa Rave

An offline music visualiser for a Windows 11 media PC. It draws to whatever the PC is playing,
or to an audio file you open. Nothing is recorded or sent anywhere.

This is an early build: the visual is a placeholder.

## Using it

- **Listen to this PC** (Windows only), then play music in any app.
- **Open a file**, or drop one on the window.

| Key | Action |
|---|---|
| F or double-click | Fullscreen |
| Esc | Leave fullscreen |
| D | Debug overlay |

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

# Sofa Rave

An offline music visualiser for a Windows 11 media PC. It draws to whatever the PC is playing,
or to an audio file you open. Nothing is recorded or sent anywhere.

There are two visuals: Ribbons, and Butterchurn with MilkDrop presets (see
[CREDITS.md](CREDITS.md)).

**Warning:** this app shows flashing images and fast-moving patterns, which can trigger
seizures in people with photosensitive epilepsy. Stop if anyone feels unwell.

## Using it

- **Listen to this PC** (Windows only), then play music in any app.
- **Open a file**, or drop one on the window.

| Key | Action |
|---|---|
| F, double-click or the maximise button | Fullscreen |
| Esc | Leave fullscreen. In TV mode, a second press quits |
| D | Debug overlay |
| V, Up or Down | Switch visual |
| N or Right | Next preset |
| Left | Previous preset |

Butterchurn changes preset every 30 seconds. On the start screen, Up and Down move between
the buttons.

The screen stays on while the window is showing. After 10 minutes of silence the picture
fades to black, and it fades back when sound returns.

## TV mode

Started with `--tv`, the app opens fullscreen and listens without any clicks. If capture
fails or drops it tries again every 3 seconds. Only one copy runs at a time.

## Getting the Windows .exe

Each push builds it in GitHub Actions. Download the `SofaRave-windows` artifact from the run.
Before unzipping, right-click the zip, choose **Properties**, tick **Unblock** if it is there,
then **OK**. Unzip it and run the .exe. Nothing needs installing.

The .exe is not code-signed, so SmartScreen may warn you: choose **More info**, then **Run anyway**.

### Start it with Windows

1. Put the .exe somewhere it will stay, such as `C:\SofaRave`.
2. Press Win+R, type `shell:startup` and press Enter.
3. In that folder choose **New > Shortcut**, and enter
   `"C:\SofaRave\SofaRave-0.1.0.exe" --tv`.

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

To choose which presets ship, run `npm run judge` (K keeps, X bins, U undoes; answers are
saved in `presets-judged.json`), then `npm run presets` and commit the result.

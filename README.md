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

Started with `--tv`, the app opens fullscreen on the TV (an external display, if there is
one) and listens without any clicks. If capture fails or drops it tries again every 3 seconds.
Only one copy runs at a time.

## Installing on Windows

Each push builds the app in GitHub Actions. Download the `SofaRave-windows` artifact from
the run. It is a zip of the whole app folder.

1. Right-click the zip, choose **Properties**, tick **Unblock** if it is there, then **OK**.
   This stops SmartScreen interrupting the app at startup.
2. Extract it to a folder that will stay put, such as `C:\SofaRave`.
3. Run `Sofa Rave.exe` from that folder. Nothing needs installing.

The app is not code-signed, so SmartScreen may still warn you: choose **More info**, then
**Run anyway**.

To update, quit the app and extract the new zip over the same folder.

### Start it with Windows

1. Press Win+R, type `shell:startup` and press Enter.
2. In that folder choose **New > Shortcut**, and enter `"C:\SofaRave\Sofa Rave.exe" --tv`.

It starts once you are signed in. If the TV is on a laptop, also set closing the lid to
**Do nothing** in Windows power settings.

## Optional firewall block

The app blocks its own network access. To have Windows block it too, add an outbound block
rule for `C:\SofaRave\Sofa Rave.exe` in Windows Defender Firewall with Advanced Security.

## Developing

Needs Node 22.12 or later.

    npm ci
    npm run dev
    npm test

The first `npm run dev` downloads Electron.

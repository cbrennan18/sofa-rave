# Sofa Rave

An offline music visualiser for a Windows 11 media PC. It draws to whatever the PC is playing,
or to an audio file you open. Nothing is recorded or sent anywhere.

There are three visuals: Ribbons, which shows at launch; The Marina, a ride along the river in
Cork; and Butterchurn with MilkDrop presets (see [CREDITS.md](CREDITS.md)).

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
| Left or Right | Previous or next visual, or preset in Butterchurn |
| Down | Butterchurn |
| Up | Back from Butterchurn to the visual you left |
| M | Next season (The Marina) or colour mood (Ribbons) |
| N | Next time of day (The Marina) |

The Marina goes from morning to night in 12 minutes and changes season each day. Rain and wind come
and go. Ribbons is coloured by four moods, Dusk, Harbour, Ember and Aurora, each taking about five
minutes and melting into the next. Butterchurn changes preset every 30 seconds. On the start
screen, Up and Down move between the buttons.

The screen stays on while the window is showing. When listening to this PC, the picture fades to
black after 10 minutes of silence, and fades back when sound returns.

## TV mode

Started with `--tv`, the app opens fullscreen and listens without any clicks. If capture
fails or drops it tries again every 3 seconds. Only one copy runs at a time.

## Getting the Windows .exe

Download `SofaRave.exe` from the
[latest release](https://github.com/cbrennan18/sofa-rave/releases/latest). Before running it,
right-click the download, choose **Properties**, tick **Unblock** if it is there, then **OK**.
Nothing needs installing.

The .exe is not code-signed, so SmartScreen may warn you: choose **More info**, then **Run anyway**.

### Start it with Windows

1. Put the .exe somewhere it will stay, such as `C:\SofaRave`.
2. Press Win+R, type `shell:startup` and press Enter.
3. In that folder choose **New > Shortcut**, and enter
   `"C:\SofaRave\SofaRave.exe" --tv`.

## Developing

Needs Node 22.12 or later.

    npm ci
    npm run dev
    npm test

The first `npm run dev` downloads Electron.

To choose which presets ship, run `npm run judge` (K keeps, X bins, U undoes; answers are
saved in `presets-judged.json`), then `npm run presets` and commit the result.

The project site is `site/`; `npm run site` builds it with the app's Ribbons files and serves it
locally. Pushing to `main` publishes it with GitHub Pages. To make a release, set the version in
`package.json`, commit, push, then push a `v` tag:

    git tag vX.Y.Z
    git push origin vX.Y.Z

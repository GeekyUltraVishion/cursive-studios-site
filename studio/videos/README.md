# Video templates

Product motion graphics made in code. Each template is one HTML page that draws a 12-second vertical video
(1080x1920, for Reels, Shorts and TikTok); `render.mjs` turns it into an MP4. These files are not part of the
website and are not deployed.

| Template | Style | Sample |
| --- | --- | --- |
| `calm.html` | Warm and smooth: a 3D bottle rises in, the camera moves to the label, three features, end card | `samples/calm-saltmeadow.mp4` |
| `bold.html` | Bold and fast: a new shot about every second, screen-filling words, colour blocks, flashes and shakes, cut to 120 BPM | `samples/bold-saltmeadow.mp4` |

"Saltmeadow" is a made-up brand for the samples. Only make a video for a real brand with that client's go-ahead
and their own name, wording and claims.

## Make one for a client

1. Copy a template, for example `bold.html` to `bold-clientname.html`.
2. At the top of its script, change the `BRAND` block: name, product, wording, features, call to action, and the bottle colour.
   The calm template's background and text colours are the CSS variables at the top of the file; the bold one's
   four colour blocks are `C` under `BRAND`.
3. Check the layout with a few still frames, then render the whole video:

```bash
node studio/videos/render.mjs bold-clientname --keys
```

```bash
node studio/videos/render.mjs bold-clientname
```

The MP4 lands in `studio/videos/out/` (not committed). Add music in Instagram, CapCut or any editor; the bold
template's cuts land on a 120 BPM beat.

To preview a template live in a browser, run the site's local server from the repo root
(`npx http-server -p 4173 -c-1 .`) and open `http://localhost:4173/studio/videos/bold.html`. The page shows its
first frame; in the browser console, `renderFrame(5)` jumps to 5 seconds.

## Needs

- Node 18+ and ffmpeg
- Playwright with Chromium: `npm i -g playwright` then `npx playwright install chromium`
- On a computer with a graphics card, add `--gpu` to render faster. Without it the 3D is drawn in software,
  which is slower (a few minutes for 12 seconds) but works anywhere, including Claude Code cloud sessions.

## How a template works

- `window.renderFrame(t)` draws the frame at `t` seconds; `window.DUR` is the length. Every frame is worked out
  from `t` alone (no timers), so a render is exact and repeatable.
- The bottle is a Three.js model (`/js/vendor/three.module.min.js`) with a label drawn from `BRAND`, lit by a
  baked studio environment. Words and colour blocks are HTML on top of or behind the 3D canvas.
- The bold template is a list of shots (`shots`): each has a start, an end and a function that returns the
  background, the layers behind and in front of the bottle, and where the bottle sits. To change a shot, edit its
  function; to change the pace, change the start and end times.

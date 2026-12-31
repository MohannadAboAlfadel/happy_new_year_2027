# 2027 — Compiling the Future

A 20-second, 9:16 generative Reel for **@mohannad1.dev**. An executable TypeScript sequence drives a WebGL 2 scene, a live Monaco source view, and optional synthesized sound effects. All visuals are generated at runtime. Fonts are bundled locally via the IBM Plex Fontsource packages.

## Run locally

Use Node.js 20.19+ or 22.12+ and a recent Chromium browser with hardware acceleration enabled.

```bash
npm install
npm run dev
```

Open [the local studio](http://127.0.0.1:5173/). The studio opens on a paused shot of the initialization sequence. **Play** starts from the dark opening and holds the last frame at 20 seconds. Chapter buttons and the timeline let you scrub the scene and source together.

```bash
npm run typecheck
npm run build
npm run preview
```

Serve the generated `dist/` directory over HTTP for production. WebGL and Monaco's worker need a normal HTTP origin.

## Playback

| Key | Action |
| --- | --- |
| Space | Play or pause |
| R | Reset the playhead to zero and play |
| F | Enter or leave fullscreen |
| H | Toggle the clean composition while keeping the playhead |
| M | Toggle synthesized sound effects |

The **Recording mode** button opens a clean composition paused at zero. Press **H** or double-click the reel to return to the studio. Use `?record=1&quality=high` to open directly in recording mode. Audio starts muted on each new page load.

| Time | Scene |
| --- | --- |
| 0–3 s | Reveal the 2026 particle glyph and initialize the archive |
| 3–6 s | Fragment the glyph into a rotating 3D vortex, with three countdown hits |
| 6–10 s | Accelerate the five spiral arms and converge on 2027 |
| 10–12 s | Release radial sparks and three angled shockwave rings |
| 12–16 s | Fire layered procedural bursts and reveal the greeting |
| 16–20 s | Stabilize the camera and reveal the signature |

## Export MP4 directly

From the project directory, run:

```bash
npm run export:mp4
```

The exporter opens an isolated, headless Edge or Chrome instance, renders **1,200 frames** from the project timeline, and writes `output/2027-compiling-the-future.mp4`. The result is **1080 × 1920**, **60 FPS**, and **20 seconds**, with the animation, live code, overlays, and synthesized sound effects. Import it directly into a 9:16 CapCut project. The render can take longer than the duration of the video.

Use Node.js 22.12 or newer, Edge or Chrome with WebGL 2, and [FFmpeg](https://ffmpeg.org/download.html) with the `libx264` encoder. FFmpeg can be on PATH or in `output/export-tools/`. Set `FFMPEG_PATH` or `REEL_BROWSER` to an executable path if you need to choose one explicitly. The command starts and stops its own loopback server and leaves existing MP4 files intact.

```bash
npm run export:mp4 -- --mute --output output/2027-silent.mp4
```

High is the default render preset. Use `--quality medium` or `--quality low` to reduce particle complexity while keeping the same frame size and frame rate.

## Capture in OBS and edit in CapCut

1. Set a **1080 × 1920** browser viewport in Chromium or use a portrait display at that resolution. For a virtual viewport, use responsive mode at 1080 × 1920, browser zoom 100%, and device scale factor 1. In recording mode the composition fits the available screen, while the WebGL canvas always renders its upper section at **1080 × 1152**. A landscape fullscreen viewport will show side margins.
2. Select High or choose Medium if the live FPS meter drops during a rehearsal. Open recording mode. Use **M** if you want the synthesized effects.
3. In OBS, set both **Base (Canvas)** and **Output (Scaled)** to **1080 × 1920**, at **60 FPS**. Capture the composition, crop window chrome where needed, and confirm the preview fills the canvas edge to edge. Use hardware encoding if available. Start recording, then press **R**. Wait until the final frame holds before stopping. Use 30 FPS if preview and capture cannot sustain 60.
4. Import the file into a **9:16** CapCut project. Trim to the dark opening and keep exactly **00:20**. Add your chosen sound in CapCut if the browser was muted. Export at **1080p** and match the capture frame rate. The held frame can be used as a thumbnail.

## Customize and profile

- Edit `src/config.ts` for the brand colors, font names, time markers, seed, copy, and quality presets. Keep the 60/40 layout in `src/style.css` aligned with `frame.visualHeight` when changing the composition.
- Edit `src/future.ts` to change the real orchestration. Monaco displays an excerpt of that file in read-only mode. There is no execution path from editor text to JavaScript.
- `src/core/Timeline.ts` defines GSAP envelopes. The renderer evaluates them at absolute time, so seek and restart recreate the same particle positions for a given preset and frame.
- `src/shaders/` contains the GPU effects. Number targets come from seeded sampling of the locally loaded glyphs. Firework trajectories use an analytical gravity and drag solution, with time-shifted trail samples and secondary burst origins on the parent trajectories.
- `src/audio/Audio.ts` generates timing cues with Web Audio. Change the cue envelopes or keep the capture silent.
- Low renders **8,000** main particles, Medium **15,000**, and High **25,000**. Ambient dust and firework sparks are separate batches. Auto starts at Medium and drops to Low after two consecutive slow sampling windows. Recording locks the selected result and native buffer dimensions.
- The studio reports submitted frames per second in rolling windows during playback. The playhead advances on a 60 FPS frame grid and skips frames to preserve timing when rendering falls behind. Display refresh rate, GPU choice, browser acceleration, and encoding overhead affect the result.

## Verification on the development machine

- The direct MP4 export was verified with ffprobe at **1080 × 1920**, **60 FPS**, **1,200 frames**, and **20.000 seconds**, with H.264 video and AAC audio. Extracted frames confirmed the animation and Monaco editor were both present.
- The TypeScript check and Vite production build passed. Vite reports a size warning for the bundled Monaco editor (3.67 MB minified, 950 KB gzip).
- Automated Edge playback verified all six chapters, the 20-second end hold, identical render output after seeking back to the same timestamp, restart, pause, fullscreen, audio toggle, the 390 px-wide layout, and clean recording mode.
- On the NVIDIA GeForce RTX 2050 using Edge, the High preset measured **60 FPS median** across 18 rolling windows in the production recording view at **1080 × 1920**, with samples from **57 to 60 FPS**. This measures browser frame submissions during the Reel. OBS encoding and CapCut export were outside the benchmark.

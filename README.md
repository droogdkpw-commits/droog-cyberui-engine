![banner](assets/banner.svg)

[![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?style=flat-square&logo=javascript&logoColor=white)](https://github.com/droogdkpw-commits/droog-cyberui-engine)
[![Zero-dependencies](https://img.shields.io/badge/Zero--dependencies-00ff9d?style=flat-square)](https://github.com/droogdkpw-commits/droog-cyberui-engine)
[![License MIT](https://img.shields.io/badge/License-MIT-00e5ff?style=flat-square)](LICENSE)
[![60 FPS](https://img.shields.io/badge/60_FPS-ff2ec4?style=flat-square)](https://github.com/droogdkpw-commits/droog-cyberui-engine)
[![Vanilla](https://img.shields.io/badge/Vanilla-ffb300?style=flat-square)](https://github.com/droogdkpw-commits/droog-cyberui-engine)

# DROOG-CyberUI-Engine

A **zero-dependency** WebGL/Canvas shader & glitch animation library for cyberpunk site effects, guaranteed **60 FPS**. No npm dependencies, no CDN runtime dependencies, no bundler required — just vanilla ES modules you can import straight into a page. Built and tuned in the DROOG.DIGITAL digital workshop.

![Interactive demo](assets/demo.png)

> **Живое демо:** https://droogdkpw-commits.github.io/droog-cyberui-engine/

## Features

- ⚡ **Zero dependencies** — nothing to `npm install`, no CDN, no build step.
- 🎞️ **Guaranteed 60 FPS** — fixed-timestep engine, `devicePixelRatio`-aware rendering, tab-visibility auto-pause.
- 🌧️ **MatrixRain** — classic digital rain with neon-green glyphs, adjustable speed/density/font size and trails.
- ✨ **ParticleField** — reactive 3D particle field projected manually onto a 2D canvas (no Three.js), with mouse attract/repel and warp.
- 🌆 **NeonParallax** — layered parallax grid / horizon + glow that responds to mouse movement.
- 📺 **CRTGlitch** — glitch text with RGB-split, scanlines and jitter, triggerable programmatically or on an interval.
- 🖥️ **CyberUI engine** — rAF loop, FPS governor, resize handling, effect registry and a live FPS meter callback.
- 🎛️ **Interactive demo** — a DROOG.DIGITAL OS–styled playground with live sliders, effect switcher, FPS counter and a one-click "Copy ready code" button.

## Quick start

Serve the repo root (ES modules require `http(s)`, not `file://`):

```bash
# any static server works — no dependencies required
npx --yes serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080/`. To embed an effect in your own page:

```js
import { CyberUI, MatrixRain } from './src/index.js';

const canvas = document.querySelector('#fx');
const engine = new CyberUI({ fps: 60, onFps: (fps) => console.log('FPS:', fps) });

engine.mount(canvas, new MatrixRain({ color: '#00ff9d', speed: 1.2, density: 0.3 }));
engine.setParams({ density: 0.5 });   // live updates, no re-mount
engine.destroy();                     // clean teardown
```

## API

| Export | Description |
| --- | --- |
| `CyberUI` | The unified engine: rAF loop, 60 FPS governor, resize + DPR handling, effect registry, FPS meter. |
| `MatrixRain` | Digital-rain canvas effect. Config: `speed`, `density`, `fontSize`, `color`, `headColor`, `trail`, `glyphs`. |
| `ParticleField` | Manual-3D-projected particles. Config: `count`, `depth`, `speed`, `size`, `color`, `glow`, `warp`, `mouseMode` (`repel`/`attract`/`none`), `mouseForce`, `link`, `linkDistance`. |
| `NeonParallax` | Parallax grid/horizon with glow. Config: `color`, `glow`, `parallax`, `horizon`, `speed`, `sun`, `sunColor`, `gridLines`. |
| `CRTGlitch` | Glitch text. Config: `text`, `color`, `fontSize`, `intensity`, `interval`, `duration`, `scanlines`, `rgbSplit`, `jitter`. Method: `.glitch(ms)`. |

**`CyberUI` methods**

| Method | Description |
| --- | --- |
| `mount(canvas, effect)` | Attach a canvas + effect and start the loop. |
| `switchEffect(effect)` | Swap the active effect without restarting the loop. |
| `setParams(partial)` | Merge live config into the current effect. |
| `register(name, effect)` | Add an effect to the named registry. |
| `destroy()` | Stop the loop and release all listeners/resources. |

**Effect contract** — every effect implements `resize(w, h, dpr)`, `update(state)`, `render(ctx, state)`, `setParams(partial)`, `dispose()`.

## Architecture

```
                        ┌─────────────────────────────┐
                        │         CyberUI            │
                        │  requestAnimationFrame loop │
                        │  fixed 60 Hz timestep       │
                        │  DPR + resize handling      │
                        │  tab-visibility auto-pause  │
                        │  effect registry            │
                        └──────────────┬──────────────┘
                                       │ state { dt, time, w, h, dpr, mouse }
                 ┌─────────────────────┼─────────────────────┐
                 ▼                     ▼                     ▼
        ┌────────────────┐   ┌────────────────┐   ┌────────────────┐
        │   MatrixRain    │   │  ParticleField  │   │   NeonParallax  │
        └────────────────┘   └────────────────┘   └────────────────┘
                 │                     │                     │
                 └─────────────────────┼─────────────────────┘
                                       │ render(ctx, state)
                 ┌─────────────────────┼─────────────────────┐
                 ▼                     ▼                     ▼
        ┌────────────────┐   ┌────────────────┐   ┌────────────────┐
        │   CRTGlitch     │   │  custom effects │   │  (your plugin)  │
        └────────────────┘   └────────────────┘   └────────────────┘
```

## 60 FPS performance notes

- The loop advances simulation with a **fixed 60 Hz timestep** and renders once per `requestAnimationFrame`, so motion stays deterministic even when a monitor runs at 120/144 Hz.
- Rendering uses **CSS-pixel coordinates** with a single `setTransform(dpr, …)` per frame and a capped `devicePixelRatio` of 2, keeping fill-rates predictable on HiDPI screens.
- Effects avoid per-frame allocations: `ParticleField` projects into a reused array, `MatrixRain` reuses column objects, and glow (`shadowBlur`) is opt-in and bounded.
- When the tab is hidden, the engine **auto-pauses** (no wasted rAF work); it resumes on return.
- Heavy options — particle `link` (O(n²)) and large `shadowBlur` radii — default to off or modest values to protect the 60 FPS budget.

## Разработано в цифровой мастерской DROOG.DIGITAL
Заказать кастомную разработку сайта или автоматизации: https://droogdkpw-commits.github.io/my-portfolio/?v=20261128_1557
Telegram: @BotAgent333pomogy_bot | Email: taknadavlad@gmail.com

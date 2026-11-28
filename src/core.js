/**
 * DROOG-CyberUI-Engine — core engine
 * Zero-dependency WebGL/Canvas shader & glitch animation engine for cyberpunk site effects.
 * Copyright (c) 2026 DROOG.DIGITAL — MIT License.
 *
 * The CyberUI class owns a single requestAnimationFrame loop, keeps a fixed
 * 60 Hz simulation timestep, auto-pauses when the tab is hidden, handles
 * devicePixelRatio + element resize, and dispatches a standard `state` object
 * to whichever effect is currently mounted.
 *
 * Effect contract (all four shipped effects implement this):
 *   constructor(config)  -> merge user config over defaults
 *   resize(w, h, dpr)    -> (re)build any per-size state
 *   update(state)        -> advance simulation by state.dt seconds
 *   render(ctx, state)   -> draw one frame in CSS-pixel coordinates
 *   setParams(partial)   -> merge live config changes
 *   dispose()            -> release timers / resources
 *
 * `state` shape passed to effects:
 *   { dt, time, width, height, dpr, mouse: { x, y, nx, ny, active } }
 */

const DEFAULT_FPS = 60;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function sanitizeFps(fps) {
  return Number.isFinite(fps) && fps > 0 ? fps : DEFAULT_FPS;
}

export class CyberUI {
  constructor(options = {}) {
    this.fps = sanitizeFps(options.fps);
    this.onFps = typeof options.onFps === 'function' ? options.onFps : null;

    this.canvas = null;
    this.ctx = null;
    this.effect = null;
    this.params = {};

    // Named effect registry so integrations can look effects up later.
    this.registry = new Map();

    this.running = false;
    this._wasRunning = true;

    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this._raf = 0;
    this._last = 0;
    this._accumulator = 0;
    this._simTime = 0;
    this._frameInterval = 1000 / this.fps;
    this._lastDt = this._frameInterval / 1000;

    this._mouse = { x: 0, y: 0, nx: 0, ny: 0, active: false };

    this._resizeObserver = null;

    this._bound = {
      loop: this._loop.bind(this),
      resize: this._resize.bind(this),
      visibility: this._onVisibility.bind(this),
      pointerMove: this._onPointerMove.bind(this),
      pointerLeave: this._onPointerLeave.bind(this),
    };

    // Rolling FPS meter window (timestamps of recent rAF frames, in ms).
    this._fpsFrames = [];
    this._fpsWindow = 1000;
  }

  /** Register an effect under a name (also done automatically in mount). */
  register(name, effect) {
    if (name && effect) this.registry.set(name, effect);
    return this;
  }

  /** Attach a canvas + effect and start the loop. */
  mount(canvas, effect) {
    if (!canvas || !effect) {
      throw new Error('CyberUI.mount(canvas, effect) requires a canvas element and an effect instance.');
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) {
      throw new Error('CyberUI: could not acquire a 2D rendering context.');
    }

    this.effect = effect;
    if (effect.name) this.register(effect.name, effect);

    canvas.addEventListener('pointermove', this._bound.pointerMove);
    canvas.addEventListener('pointerleave', this._bound.pointerLeave);

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this._resize());
      this._resizeObserver.observe(canvas);
    }
    window.addEventListener('resize', this._bound.resize);
    document.addEventListener('visibilitychange', this._bound.visibility);

    this._resize();
    this._start();
    return this;
  }

  /** Merge live parameters into the current effect (and the engine store). */
  setParams(params = {}) {
    this.params = { ...this.params, ...params };
    if (this.effect && typeof this.effect.setParams === 'function') {
      this.effect.setParams(params);
    }
    return this;
  }

  /** Swap the active effect without touching the loop or listeners. */
  switchEffect(effect) {
    if (!effect) return this;

    if (this.effect && typeof this.effect.dispose === 'function') {
      this.effect.dispose();
    }
    this.effect = effect;
    if (effect.name) this.register(effect.name, effect);
    if (typeof effect.resize === 'function') {
      effect.resize(this.width, this.height, this.dpr);
    }
    return this;
  }

  /** Tear down the engine completely. */
  destroy() {
    this._stop();

    if (this.canvas) {
      this.canvas.removeEventListener('pointermove', this._bound.pointerMove);
      this.canvas.removeEventListener('pointerleave', this._bound.pointerLeave);
    }

    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    window.removeEventListener('resize', this._bound.resize);
    document.removeEventListener('visibilitychange', this._bound.visibility);

    if (this.effect && typeof this.effect.dispose === 'function') {
      this.effect.dispose();
    }

    this.effect = null;
    this.registry.clear();
    this.canvas = null;
    this.ctx = null;
    return this;
  }

  _start() {
    if (this.running) return;
    this.running = true;
    this._last = performance.now();
    this._accumulator = 0;
    this._raf = requestAnimationFrame(this._bound.loop);
  }

  _stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
  }

  _loop(now) {
    if (!this.running) return;
    this._raf = requestAnimationFrame(this._bound.loop);

    let elapsed = now - this._last;
    this._last = now;
    // Guard against the huge delta produced when a tab wakes back up.
    if (elapsed > 250) elapsed = 250;

    this._accumulator += elapsed;

    // Fixed 60 Hz simulation steps; rendering happens once per rAF frame.
    while (this._accumulator >= this._frameInterval) {
      this._simTime += this._frameInterval / 1000;
      this._lastDt = this._frameInterval / 1000;
      this._step(this._lastDt);
      this._accumulator -= this._frameInterval;
    }

    this._draw();
    this._meter(now);
  }

  _step(dt) {
    if (this.effect && typeof this.effect.update === 'function') {
      this.effect.update(this._state(dt));
    }
  }

  _draw() {
    if (!this.ctx || !this.effect || typeof this.effect.render !== 'function') return;
    const state = this._state(this._lastDt);
    this.ctx.save();
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.effect.render(this.ctx, state);
    this.ctx.restore();
  }

  _state(dt) {
    return {
      dt,
      time: this._simTime,
      width: this.width,
      height: this.height,
      dpr: this.dpr,
      mouse: { x: this._mouse.x, y: this._mouse.y, nx: this._mouse.nx, ny: this._mouse.ny, active: this._mouse.active },
    };
  }

  _resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;

    const bw = Math.round(w * this.dpr);
    const bh = Math.round(h * this.dpr);
    if (this.canvas.width !== bw) this.canvas.width = bw;
    if (this.canvas.height !== bh) this.canvas.height = bh;

    if (this.effect && typeof this.effect.resize === 'function') {
      this.effect.resize(w, h, this.dpr);
    }
  }

  _onVisibility() {
    if (document.hidden) {
      this._wasRunning = this.running;
      this._stop();
    } else if (this._wasRunning) {
      this._start();
    }
  }

  _onPointerMove(e) {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this._mouse.x = x;
    this._mouse.y = y;
    this._mouse.nx = clamp(x / Math.max(1, rect.width), 0, 1);
    this._mouse.ny = clamp(y / Math.max(1, rect.height), 0, 1);
    this._mouse.active = true;
  }

  _onPointerLeave() {
    this._mouse.active = false;
  }

  _meter(now) {
    if (!this.onFps) return;
    this._fpsFrames.push(now);
    const cutoff = now - this._fpsWindow;
    while (this._fpsFrames.length && this._fpsFrames[0] < cutoff) {
      this._fpsFrames.shift();
    }
    if (this._fpsFrames.length > 1) {
      const span = (now - this._fpsFrames[0]) / 1000;
      const fps = (this._fpsFrames.length - 1) / span;
      this.onFps(Math.round(fps * 10) / 10);
    }
  }
}

export default CyberUI;

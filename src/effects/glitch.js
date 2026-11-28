/**
 * CRTGlitch — CRT glitch text effect with RGB split, scanlines, jitter and slice
 * displacement. Can be triggered programmatically (glitch()) or on an interval.
 * Copyright (c) 2026 DROOG.DIGITAL — MIT License.
 */

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

export class CRTGlitch {
  constructor(config = {}) {
    this.name = 'CRTGlitch';
    this.config = {
      text: 'DROOG.DIGITAL',
      color: '#00ff9d',
      accent: '#00e5ff',
      fontSize: 56,
      intensity: 0.6,   // glitch strength multiplier
      interval: 1200,   // ms between automatic glitches (0 disables)
      duration: 240,    // ms a glitch burst lasts
      scanlines: true,
      rgbSplit: true,
      jitter: true,
      font: 'monospace',
      ...config,
    };
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this._until = 0;
    this._timer = null;
    this._off = null;
    this._octx = null;
    this._syncTimer();
  }

  _ensureOffscreen() {
    if (typeof document === 'undefined') return null;
    if (!this._off) {
      this._off = document.createElement('canvas');
      this._octx = this._off.getContext('2d');
    }
    if (this._off && (this._off.width !== Math.round(this.width * this.dpr) ||
        this._off.height !== Math.round(this.height * this.dpr))) {
      this._off.width = Math.max(1, Math.round(this.width * this.dpr));
      this._off.height = Math.max(1, Math.round(this.height * this.dpr));
    }
    return this._octx;
  }

  _syncTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    const iv = this.config.interval;
    if (iv > 0) {
      this._timer = setInterval(() => this.glitch(), iv);
    }
  }

  /** Trigger a glitch burst programmatically. */
  glitch(duration) {
    this._until = performance.now() + (duration || this.config.duration || 240);
    return this;
  }

  resize(w, h, dpr) {
    this.width = w;
    this.height = h;
    this.dpr = dpr || 1;
    this._ensureOffscreen();
  }

  update() {
    // Interval-driven bursts are handled by the timer; nothing to advance here.
  }

  render(ctx, state) {
    const w = this.width;
    const h = this.height;
    if (!w || !h) return;

    const { color, accent, fontSize, intensity, scanlines, rgbSplit, jitter, font, text } = this.config;
    const glitching = performance.now() < this._until;
    const amount = glitching ? (intensity || 0) : 0;

    // --- Render the "clean" scene into an offscreen canvas -----------------
    const octx = this._ensureOffscreen();
    if (octx) {
      octx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      octx.fillStyle = '#030305';
      octx.fillRect(0, 0, w, h);

      const fs = Math.min(fontSize || 56, Math.max(10, Math.floor(w / (String(text).length * 0.62))));
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.font = '700 ' + fs + 'px ' + (font || 'monospace');

      const split = rgbSplit !== false ? amount * 8 : 0;
      const jx = jitter !== false ? amount * 10 : 0;

      octx.save();
      octx.shadowColor = color;
      octx.shadowBlur = 8 + amount * 24;

      if (split > 0) {
        octx.globalAlpha = 0.8;
        octx.fillStyle = '#ff3355';
        octx.fillText(text, w / 2 - split + rand(-jx, jx), h / 2 + rand(-jx, jx));
        octx.fillStyle = accent || '#00e5ff';
        octx.fillText(text, w / 2 + split + rand(-jx, jx), h / 2 + rand(-jx, jx));
      }

      octx.globalAlpha = 1;
      octx.fillStyle = color || '#00ff9d';
      octx.fillText(text, w / 2 + rand(-jx, jx), h / 2 + rand(-jx, jx));
      octx.restore();
    }

    // --- Blit the offscreen frame, then apply slice displacement -----------
    ctx.clearRect(0, 0, w, h);
    if (this._off) {
      ctx.drawImage(this._off, 0, 0, w, h);

      if (glitching) {
        const slices = Math.max(3, Math.floor(6 * (intensity || 1)));
        for (let i = 0; i < slices; i++) {
          const y = rand(0, h);
          const bh = rand(4, 22);
          const dx = rand(-1, 1) * 40 * amount;
          ctx.drawImage(this._off, 0, y, w, bh, dx, y, w, bh);
        }
      }
    }

    // --- Scanlines overlay -------------------------------------------------
    if (scanlines !== false) {
      ctx.fillStyle = 'rgba(3, 3, 5, 0.22)';
      for (let y = 0; y < h; y += 3) {
        ctx.fillRect(0, y, w, 1);
      }
    }

    // --- Subtle vignette ---------------------------------------------------
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(3,3,5,0)');
    vg.addColorStop(1, 'rgba(3,3,5,0.5)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  setParams(p = {}) {
    Object.assign(this.config, p);
    if ('interval' in p) this._syncTimer();
    return this;
  }

  dispose() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
    this._off = null;
    this._octx = null;
  }
}

export default CRTGlitch;

/**
 * MatrixRain — classic digital-rain effect on a 2D canvas.
 * Copyright (c) 2026 DROOG.DIGITAL — MIT License.
 */

const DEFAULT_GLYPHS =
  'アィゥェォカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン' +
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$#@%&*+=<>';

export class MatrixRain {
  constructor(config = {}) {
    this.name = 'MatrixRain';
    this.config = {
      speed: 1,          // scroll multiplier
      density: 0.25,     // fraction of columns active (0..1)
      fontSize: 16,      // glyph cell size in px
      color: '#00ff9d',  // trail color
      headColor: '#e8f6ef', // leading glyph color
      trail: 0.08,       // fade alpha per frame (higher = longer trails)
      glyphs: DEFAULT_GLYPHS,
      ...config,
    };
    this.drops = [];
    this.width = 0;
    this.height = 0;
    this.columns = 0;
  }

  resize(w, h) {
    this.width = w;
    this.height = h;
    const fs = Math.max(8, this.config.fontSize || 16);
    const columns = Math.max(1, Math.floor(w / fs));
    this.columns = columns;

    // Reseed only when the column count actually changes (keeps trails smooth).
    if (this.drops.length !== columns) {
      this.drops = Array.from({ length: columns }, (_, i) => this._spawn(i, true));
    } else {
      for (let i = 0; i < this.drops.length; i++) {
        if (!this.drops[i]) this.drops[i] = this._spawn(i, true);
      }
    }
  }

  _spawn(i, spread) {
    const fs = Math.max(8, this.config.fontSize || 16);
    return {
      x: i * fs,
      y: spread ? -Math.random() * this.height : -fs,
      speed: 0.4 + Math.random() * 1.2,
      threshold: Math.random(), // column lights up when threshold < density
      glyphs: [this._randomGlyph()],
      next: 0,
    };
  }

  _randomGlyph() {
    const g = this.config.glyphs || DEFAULT_GLYPHS;
    return g[Math.floor(Math.random() * g.length)] || '0';
  }

  update(state) {
    const fs = Math.max(8, this.config.fontSize || 16);
    const { speed, density } = this.config;
    const step = (speed || 1) * fs * 10;

    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (!d) continue;
      if (d.threshold >= density) continue;

      d.y += d.speed * step * state.dt;
      d.next -= state.dt;
      if (d.next <= 0) {
        d.glyphs.unshift(this._randomGlyph());
        if (d.glyphs.length > 9) d.glyphs.pop();
        d.next = 0.04 + Math.random() * 0.12;
      }

      // Off the bottom (including the trail length) -> respawn above the top.
      if (d.y - fs * d.glyphs.length > this.height) {
        d.y = -fs * (1 + Math.random() * 4);
        d.speed = 0.4 + Math.random() * 1.2;
        d.glyphs = [this._randomGlyph()];
      }
    }
  }

  render(ctx, state) {
    const fs = Math.max(8, this.config.fontSize || 16);
    const { color, headColor, trail, density } = this.config;

    // Fade the previous frame toward the deep-space background to build trails.
    ctx.fillStyle = 'rgba(3, 3, 5, ' + (trail ?? 0.08) + ')';
    ctx.fillRect(0, 0, state.width, state.height);

    ctx.font = fs + 'px monospace';
    ctx.textBaseline = 'top';

    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (!d || d.threshold >= density) continue;

      const x = d.x;
      const y = d.y;
      const glyphs = d.glyphs;

      // Leading glyph (brightest).
      ctx.fillStyle = headColor || '#e8f6ef';
      ctx.globalAlpha = 1;
      ctx.fillText(glyphs[0] || '0', x, y);

      // Trailing glyphs (dimmer, colored).
      ctx.fillStyle = color || '#00ff9d';
      for (let t = 1; t < glyphs.length; t++) {
        ctx.globalAlpha = Math.max(0, (1 - t / glyphs.length) * 0.75);
        ctx.fillText(glyphs[t] || '0', x, y - fs * t);
      }
      ctx.globalAlpha = 1;
    }
  }

  setParams(p = {}) {
    Object.assign(this.config, p);
    return this;
  }

  dispose() {
    this.drops = [];
  }
}

export default MatrixRain;

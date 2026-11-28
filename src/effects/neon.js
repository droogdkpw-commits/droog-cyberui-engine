/**
 * NeonParallax — layered parallax synthwave grid / horizon with glow.
 * Copyright (c) 2026 DROOG.DIGITAL — MIT License.
 */

function hexToRgba(hex, a) {
  let h = String(hex || '#00ff9d').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (!Number.isFinite(n)) return 'rgba(0, 255, 157, ' + a + ')';
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + a + ')';
}

export class NeonParallax {
  constructor(config = {}) {
    this.name = 'NeonParallax';
    this.config = {
      color: '#00ff9d',   // grid / glow color
      glow: 16,           // shadowBlur radius
      parallax: 1,        // mouse parallax strength
      horizon: 0.55,      // horizon position (0..1)
      speed: 0.4,         // subtle animation speed
      sun: true,          // draw the retro sun
      sunColor: '#ff2ec4',
      accent: '#00e5ff',
      gridLines: 24,
      vanishingLines: 16,
      ...config,
    };
    this.width = 0;
    this.height = 0;
    this.t = 0;
    this.ox = 0; // smoothed parallax offset x
    this.oy = 0; // smoothed parallax offset y
  }

  resize(w, h) {
    this.width = w;
    this.height = h;
  }

  update(state) {
    this.t += state.dt * (this.config.speed || 0);

    const tx = (state.mouse.nx - 0.5) * (this.config.parallax || 0) * 2;
    const ty = (state.mouse.ny - 0.5) * (this.config.parallax || 0) * 2;
    const ease = Math.min(1, state.dt * 8);
    this.ox += (tx - this.ox) * ease;
    this.oy += (ty - this.oy) * ease;
  }

  render(ctx, state) {
    const w = this.width;
    const h = this.height;
    if (!w || !h) return;

    const { color, glow, horizon, sun, sunColor } = this.config;
    const cx = w / 2 + this.ox * w * 0.3;
    const horizonY = h * (horizon ?? 0.55) + this.oy * h * 0.1;

    // Deep-space vertical gradient.
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#030305');
    bg.addColorStop(0.55, '#0a0412');
    bg.addColorStop(1, '#05030a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Retro sun.
    if (sun !== false) {
      const r = Math.min(w, h) * 0.18;
      const glowR = r * 2.2;
      const sg = ctx.createRadialGradient(cx, horizonY, 0, cx, horizonY, glowR);
      sg.addColorStop(0, hexToRgba(sunColor || '#ff2ec4', 0.85));
      sg.addColorStop(0.35, hexToRgba(sunColor || '#ff2ec4', 0.3));
      sg.addColorStop(1, hexToRgba(sunColor || '#ff2ec4', 0));
      ctx.fillStyle = sg;
      ctx.fillRect(cx - glowR, horizonY - glowR, glowR * 2, glowR * 2);

      ctx.fillStyle = sunColor || '#ff2ec4';
      ctx.beginPath();
      ctx.arc(cx, horizonY, r * 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal slice lines cut into the sun.
      ctx.fillStyle = 'rgba(3, 3, 5, 0.85)';
      for (let i = 0; i < 5; i++) {
        const yy = horizonY - r * 0.3 + i * r * 0.14;
        const hh = r * (0.05 + i * 0.02);
        ctx.fillRect(cx - r * 0.5, yy, r, hh);
      }
    }

    // Perspective grid.
    ctx.save();
    ctx.strokeStyle = color || '#00ff9d';
    ctx.shadowColor = color || '#00ff9d';
    ctx.shadowBlur = glow || 16;
    ctx.lineWidth = 1;
    ctx.beginPath();

    const ground = h - horizonY;
    const n = Math.max(2, this.config.gridLines || 24);
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const y = horizonY + f * f * ground;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }

    const vn = Math.max(2, this.config.vanishingLines || 16);
    for (let j = -vn; j <= vn; j++) {
      const bottomX = cx + j * (w / vn) * 0.6;
      ctx.moveTo(cx, horizonY);
      ctx.lineTo(bottomX, h);
    }

    ctx.stroke();
    ctx.restore();

    // Accent glow band along the horizon.
    ctx.save();
    const band = ctx.createLinearGradient(0, horizonY - 30, 0, horizonY + 10);
    band.addColorStop(0, hexToRgba('#00e5ff', 0));
    band.addColorStop(1, hexToRgba('#00e5ff', 0.18));
    ctx.fillStyle = band;
    ctx.fillRect(0, horizonY - 30, w, 40);
    ctx.restore();
  }

  setParams(p = {}) {
    Object.assign(this.config, p);
    return this;
  }

  dispose() {}
}

export default NeonParallax;

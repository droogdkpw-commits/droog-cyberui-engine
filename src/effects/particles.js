/**
 * ParticleField — reactive 3D particle field projected onto a 2D canvas.
 * Perspective projection is computed manually (zero dependencies, no Three.js).
 * Copyright (c) 2026 DROOG.DIGITAL — MIT License.
 */

export class ParticleField {
  constructor(config = {}) {
    this.name = 'ParticleField';
    this.config = {
      count: 320,         // number of particles
      depth: 900,         // z-depth of the field
      speed: 120,         // forward warp speed (px/s in z)
      size: 2.5,          // base particle radius
      color: '#00ff9d',
      glow: true,         // shadowBlur glow on particles
      warp: true,         // continuous forward flight
      mouseMode: 'repel', // 'repel' | 'attract' | 'none'
      mouseForce: 120,    // strength of mouse interaction
      link: false,        // draw proximity links between particles
      linkDistance: 90,
      linkAlpha: 0.12,
      spread: 1,          // x/y spread multiplier
      ...config,
    };
    this.particles = [];
    this.width = 0;
    this.height = 0;
    this.focal = 400;
  }

  resize(w, h) {
    this.width = w;
    this.height = h;
    this.focal = Math.max(100, Math.min(w, h) * 0.9);
    this._seed();
  }

  _seed() {
    const count = Math.max(1, this.config.count | 0);
    // Preserve current particles when shrinking; add/remove as needed.
    if (this.particles.length > count) {
      this.particles.length = count;
    }
    while (this.particles.length < count) {
      this.particles.push(this._spawn(Math.random()));
    }
  }

  _spawn(zFrac) {
    const { depth, spread } = this.config;
    const halfW = (this.width || 1) * 0.5 * (spread ?? 1);
    const halfH = (this.height || 1) * 0.5 * (spread ?? 1);
    return {
      x: (Math.random() * 2 - 1) * halfW,
      y: (Math.random() * 2 - 1) * halfH,
      z: (zFrac == null ? Math.random() : zFrac) * (depth || 900) + 1,
      vx: 0,
      vy: 0,
    };
  }

  update(state) {
    const { speed, depth, warp, mouseMode, mouseForce } = this.config;
    const dt = state.dt;
    const f = this.focal;
    const m = state.mouse;
    const mx = (m.nx - 0.5) * this.width;
    const my = (m.ny - 0.5) * this.height;

    for (let i = 0; i < this.particles.length; i++) {
      let p = this.particles[i];

      if (warp !== false) {
        p.z -= (speed || 0) * dt;
        if (p.z <= 1) {
          p = this._spawn(1);
          this.particles[i] = p;
        }
      }

      // Mouse interaction in the x/y plane, projected to world space.
      if (mouseMode && mouseMode !== 'none' && m.active) {
        const sx = (p.x * f) / p.z;
        const sy = (p.y * f) / p.z;
        const dx = mx - sx;
        const dy = my - sy;
        const dist2 = dx * dx + dy * dy + 1;
        const force = (mouseForce || 0) * (1 / dist2) * dt * 60;
        const dir = mouseMode === 'attract' ? 1 : -1;
        const world = p.z / f;
        p.x += dx * force * dir * world;
        p.y += dy * force * dir * world;
      }
    }
  }

  render(ctx, state) {
    const { color, size, glow, link, linkDistance, linkAlpha, depth } = this.config;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const f = this.focal;
    const maxDepth = depth || 900;

    // Project every particle once, culling the ones far off-screen.
    const pts = [];
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const scale = f / p.z;
      if (!(scale > 0)) continue;
      const sx = cx + p.x * scale;
      const sy = cy + p.y * scale;
      if (sx < -60 || sx > this.width + 60 || sy < -60 || sy > this.height + 60) continue;
      const depthNorm = 1 - p.z / maxDepth; // 0 = far, 1 = near
      pts.push({ sx, sy, depthNorm });
    }

    // Optional proximity links (O(n^2); disabled by default for 60 FPS).
    if (link && pts.length > 1) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.5;
      const ld = linkDistance || 90;
      const ld2 = ld * ld;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const a = pts[i];
          const b = pts[j];
          const dx = a.sx - b.sx;
          const dy = a.sy - b.sy;
          if (dx * dx + dy * dy < ld2) {
            ctx.globalAlpha = linkAlpha ?? 0.12;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    ctx.save();
    if (glow) {
      ctx.shadowBlur = (size || 2.5) * 4;
      ctx.shadowColor = color;
    }
    ctx.fillStyle = color;

    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const r = Math.max(0.3, (size || 2.5) * (0.3 + 0.7 * pt.depthNorm));
      ctx.globalAlpha = 0.15 + 0.85 * pt.depthNorm;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  setParams(p = {}) {
    const wasCount = 'count' in p;
    Object.assign(this.config, p);
    if (wasCount && this.width) this._seed();
    return this;
  }

  dispose() {
    this.particles = [];
  }
}

export default ParticleField;

/**
 * DROOG-CyberUI-Engine — public API
 * Zero-dependency WebGL/Canvas shader & glitch animation engine.
 * Copyright (c) 2026 DROOG.DIGITAL — MIT License.
 */

import { CyberUI } from './core.js';
import { MatrixRain } from './effects/matrix.js';
import { ParticleField } from './effects/particles.js';
import { NeonParallax } from './effects/neon.js';
import { CRTGlitch } from './effects/glitch.js';

export { CyberUI, MatrixRain, ParticleField, NeonParallax, CRTGlitch };

// Convenience map of the shipped effects.
export const effects = {
  MatrixRain,
  ParticleField,
  NeonParallax,
  CRTGlitch,
};

export default CyberUI;

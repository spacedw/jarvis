import { initCore } from './core/orb.js';
import { initStarfield } from './core/starfield.js';

// Boot starfield background
initStarfield(document.getElementById('lp-starfield-canvas'));

// Boot 3D orb
const orbCanvas = document.getElementById('lp-core-canvas');
if (orbCanvas) {
  try { initCore(orbCanvas); } catch { orbCanvas.style.display = 'none'; }
}

// Loads the photoscanned materials and sky (all CC0, see assets/CREDITS.md).
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const FULL = ['diff', 'nor', 'rough'], PAIR = ['diff', 'nor'];
const LIST = {
  leafy_grass: PAIR, forrest_ground_03: PAIR, forest_leaves_02: PAIR, pine_bark: PAIR, denim_fabric: PAIR, hessian_230: PAIR,
  asphalt_04: FULL, asphalt_02: FULL, plywood: FULL, red_brick_03: FULL, weathered_brown_planks: FULL, concrete_floor_worn_001: FULL,
};
const base = new URL('../assets/', import.meta.url).href;

/** tex.<name>.<diff|nor|rough>, plus tex.sky (tonemapped jpg) and tex.env (HDR for lighting). */
export const tex = {};

export async function loadAssets(onProgress) {
  const jobs = [], loader = new THREE.TextureLoader();
  let done = 0;
  const track = p => { jobs.push(p.then(v => { onProgress?.(++done / jobs.length); return v; })); };
  for (const [name, maps] of Object.entries(LIST)) {
    tex[name] = {};
    for (const m of maps) track(loader.loadAsync(`${base}tex/${name}_${m}.jpg`).then(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      if (m === 'diff') t.colorSpace = THREE.SRGBColorSpace;
      tex[name][m] = t;
    }));
  }
  track(loader.loadAsync(base + 'sky.jpg').then(t => {
    t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; tex.sky = t; // decoded by hand in the sky shader
  }));
  track(new RGBELoader().setDataType(THREE.FloatType).loadAsync(base + 'sky_1k.hdr').then(t => {
    // The sun itself is a separate light, so clip it here; the lower half becomes warm bounce light from the park.
    const { data, width: w, height: h } = t.image, out = new Uint16Array(data.length), half = THREE.DataUtils.toHalfFloat;
    for (let y = 0; y < h; y++) {
      const ground = THREE.MathUtils.smoothstep(y / h, 0.49, 0.53);
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) out[o + c] = half(THREE.MathUtils.lerp(Math.min(data[o + c] / 0.28, 9), [0.34, 0.33, 0.17][c], ground));
        out[o + 3] = half(1);
      }
    }
    const e = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
    e.flipY = true; e.wrapS = THREE.RepeatWrapping; e.minFilter = e.magFilter = THREE.LinearFilter; e.needsUpdate = true;
    tex.env = e; t.dispose();
  }));
  await Promise.all(jobs);
}

/** A shared-image copy of a texture with its own tiling. */
export function tiled(t, x, y = x) { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; }

export function pbr(name, x = 1, y = x, extra = {}) {
  const m = tex[name];
  return new THREE.MeshStandardMaterial({ map: tiled(m.diff, x, y), normalMap: tiled(m.nor, x, y), roughnessMap: m.rough ? tiled(m.rough, x, y) : null, roughness: 1, ...extra });
}

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

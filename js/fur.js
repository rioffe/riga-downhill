// Fur: the same surface drawn several times, each a little further out, with fewer and fewer hairs left.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, NOISE } from './render.js';

/** Grows hair of length `len` on a geometry with normals and uv. droop: how far the tips hang down. */
export function grow(geo, len, layers = 14, droop = .35) {
  const out = []; for (let l = 0; l <= layers; l++) {
    const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, t = l / layers, a = new Float32Array(p.count).fill(t);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * len * t, p.getY(i) + n.getY(i) * len * t - droop * len * t * t, p.getZ(i) + n.getZ(i) * len * t);
    g.setAttribute('aL', new THREE.BufferAttribute(a, 1)); out.push(g);
  } return mergeGeometries(out);
}
/** cells: how many hairs across the uv each way. */
export function furMaterial(color, cells) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .95, envMapIntensity: 1.1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = 'attribute float aL; varying float vL; varying vec2 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = aL; vF = uv;');
    s.fragmentShader = `varying float vL; varying vec2 vF; ${NOISE}\n` + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 fc = vF * vec2(${cells.map(x => x.toFixed(1)).join(',')}), clump = (vec2(vn(fc * .13), vn(fc * .13 + 40.)) - .5) * 5. * vL * vL; fc += clump; vec2 fi = floor(fc), ff = fract(fc) - .5; float fh = .35 + .65 * h21(fi);
      if (vL > .02 && (vL > fh || length(ff) > .62 * (1. - vL / fh) + .12)) discard; diffuseColor.rgb *= mix(.42, 1.2, vL) * (.82 + .36 * h21(fi + 7.));`);
  };
  m.customProgramCacheKey = () => 'fur' + cells; return m;
}

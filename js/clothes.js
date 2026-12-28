// More to wear for the skinned kids: a summer dress, dungarees, a cardigan, bows, a hairband, patterned socks, sandals and beads.
// Garments are cut from the shirts and jeans the models come with, in the rest pose, so they bend with the body. Lengths are in metres on a kid of size 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp, mulberry32 } from './sim.js';
import { canvasTex } from './assets.js';
import { EDGE } from './hats.js';
import { COATS, wearWinter } from './winter.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const comp = (a, i, c) => a[['getX', 'getY', 'getZ', 'getW'][c]](i);
const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
/** What each of the new tops is worn with: which of the model's own shirts it needs. */
export const TOPS = { dress: ['tee'], overalls: ['tee'], cardigan: ['tee', 'knit'], ...Object.fromEntries(COATS.map(c => [c, ['knit', 'knitSleeves']])) };

/** Runs `code` where the colour is decided, with vRest, the place in the rest pose: it may paint diffuseColor or discard. */
function tailor(mat, k, code) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position * ${k.toFixed(6)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 p = vRest; float ax = abs(p.x); ${code} }`);
  };
  mat.customProgramCacheKey = () => k.toFixed(6) + code; return mat;
}
const rgb = c => { const q = new THREE.Color(c); return `vec3(${[q.r, q.g, q.b].map(x => x.toFixed(4)).join(',')})`; };

/** How far a garment reaches from the body's axis: (az, y) -> metres. az is 0 at the front. Sleeves are left out. */
const AX = .015, NA = 32, DY = .025;
function hull(mesh, k) {
  const p = mesh.geometry.attributes.position, I = mesh.geometry.attributes.skinIndex, W = mesh.geometry.attributes.skinWeight, arm = mesh.skeleton.bones.map(b => /Arm|Hand/.test(b.name)), rows = new Map();
  const sleeve = Array.from({ length: p.count }, (_, i) => { let a = 0; for (let c = 0; c < 4; c++) if (arm[comp(I, i, c)]) a += comp(W, i, c); return a > .3; }), ix = mesh.geometry.index.array, A = V(), B = V(), C = V(), n = 5;
  for (let i = 0; i < ix.length; i += 3) { // points all over each triangle: the cloth is coarse
    if (sleeve[ix[i]] || sleeve[ix[i + 1]] || sleeve[ix[i + 2]]) continue; A.fromBufferAttribute(p, ix[i]); B.fromBufferAttribute(p, ix[i + 1]); C.fromBufferAttribute(p, ix[i + 2]);
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const w = n - u - v, x = (A.x * u + B.x * v + C.x * w) / n * k, z = (A.z * u + B.z * v + C.z * w) / n * k - AX, Y = (A.y * u + B.y * v + C.y * w) / n * k / DY, y = Math.round(Y); if (Math.abs(Y - y) > .3) continue; const j = (Math.round(Math.atan2(x, z) / (2 * PI) * NA) + NA) % NA; if (!rows.has(y)) rows.set(y, new Float32Array(NA)); const r = rows.get(y); r[j] = Math.max(r[j], Math.hypot(x, z)); }
  }
  for (const r of rows.values()) { const q = r.slice(); for (let j = 0; j < NA; j++) if (!q[j]) for (let d = 1; d < NA / 2; d++) { const a = q[(j + d) % NA], b = q[(j - d + NA) % NA]; if (a || b) { r[j] = Math.max(a, b); break; } } }
  const ys = [...rows.keys()].sort((a, b) => a - b), row = y => rows.get(y) || rows.get(ys.reduce((a, b) => Math.abs(b - y) < Math.abs(a - y) ? b : a));
  return (az, y) => { const u = (az / (2 * PI) * NA + NA * 2) % NA, a = u | 0, f = u - a, v = y / DY, b = Math.floor(v), g = v - b, get = r => lerp(r[a], r[(a + 1) % NA], f); return lerp(get(row(b)), get(row(b + 1)), g); };
}

/** The point of a garment out from the body's axis at (az, y): how far, and which bones hold it there, so that what is sewn on stays on. */
function sewn(mesh, k) {
  const { position: p, skinIndex: I, skinWeight: W } = mesh.geometry.attributes, ix = mesh.geometry.index.array, arm = mesh.skeleton.bones.map(b => /Arm|Hand/.test(b.name)), T = [], ray = new THREE.Ray(), hit = V(), bc = V(), done = new Map();
  const sleeve = i => { let a = 0; for (let c = 0; c < 4; c++) if (arm[comp(I, i, c)]) a += comp(W, i, c); return a > .3; };
  for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]], v = t.map(q => V().fromBufferAttribute(p, q).multiplyScalar(k)); if (v.some(q => q.y > .84) && v.some(q => q.y < 1.03) && !t.some(sleeve)) T.push([t, v]); }
  return (az, y) => {
    const id = az.toFixed(3) + y.toFixed(3); if (done.has(id)) return done.get(id); ray.origin.set(0, y, AX); ray.direction.set(Math.sin(az), 0, Math.cos(az)); let r = 0, best; for (const q of T) { const v = q[1]; if (Math.max(v[0].y, v[1].y, v[2].y) < y || Math.min(v[0].y, v[1].y, v[2].y) > y) continue; if (ray.intersectTriangle(...v, false, hit)) { const d = hit.distanceTo(ray.origin); if (d > r) { r = d; best = q; } } }
    if (!best) { done.set(id, null); return null; } THREE.Triangle.getBarycoord(V(Math.sin(az) * r, y, Math.cos(az) * r + AX), ...best[1], bc); const sum = new Map(); best[0].forEach((q, n) => { for (let c = 0; c < 4; c++) { const w = comp(W, q, c) * bc.getComponent(n); if (w > 0) sum.set(comp(I, q, c), (sum.get(comp(I, q, c)) || 0) + w); } });
    const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), all = top.reduce((a, b) => a + b[1], 0); while (top.length < 4) top.push([0, 0]); const out = { r, bones: top.map(q => q[0]), weights: top.map(q => q[1] / all) }; done.set(id, out); return out;
  };
}

/** The same skin weights in a new shape: put(v, i) moves a rest-pose vertex. */
function reshaped(geo, k, put) {
  const g = geo.clone(), n = geo.attributes.position.count, a = new Float32Array(n * 3), v = V(), p = geo.attributes.position; g.deleteAttribute('position'); g.deleteAttribute('normal');
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).multiplyScalar(k); put(v, i); a.set([v.x / k, v.y / k, v.z / k], i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals();
  const same = new Map(), N = g.attributes.normal, key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; // join the normals across the seams of the texture
  for (let i = 0; i < n; i++) { const q = key(i); if (!same.has(q)) same.set(q, V()); same.get(q).add(v.fromBufferAttribute(N, i)); }
  for (let i = 0; i < n; i++) { v.copy(same.get(key(i))).normalize(); N.setXYZ(i, v.x, v.y, v.z); } return g;
}

/** The turned-up ends of long jeans, in place of the model's own frayed edge, which is cut off at HEMS.cut. It goes on from the cloth above, texture and all, mirrored. */
const HEMS = { cut: .148, end: .079, tilt: .09 }; // tilt: how much lower it is behind, by metre
function hems(jeans, k) {
  const { position: P, uv: U, normal: O } = jeans.geometry.attributes, ix = jeans.geometry.index.array, names = jeans.skeleton.bones.map(b => b.name), ray = new THREE.Ray(), hit = V(), bc = V(), n = 72, top = HEMS.cut + .002, pos = [], nor = [], uv = [], ji = [], jw = [];
  for (const side of ['Left', 'Right']) {
    const sg = side === 'Left' ? 1 : -1, T = []; for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]], v = t.map(q => V().fromBufferAttribute(P, q).multiplyScalar(k)); if (v.every(q => q.x * sg > 0) && v.some(q => q.y < .24) && v.some(q => q.y > .08)) T.push({ t, v, lo: Math.min(...v.map(q => q.y)), hi: Math.max(...v.map(q => q.y)) }); }
    const c = V(); let m = 0; for (const { v } of T) for (const q of v) if (q.y > top - .01 && q.y < top + .03) { c.add(q); m++; } c.divideScalar(m || 1);
    const out = (az, y) => { let far = 0, best = null; ray.origin.set(c.x, y, c.z); ray.direction.set(Math.sin(az), 0, Math.cos(az)); for (const q of T) if (q.lo <= y && q.hi >= y && ray.intersectTriangle(...q.v, false, hit)) { const d = hit.distanceTo(ray.origin); if (d > far) { far = d; best = q; } } return [far, best]; };
    const ring = y => { const l = Array.from({ length: n }, (_, i) => out(i / n * 2 * PI, y)[0]); for (let i = 0; i < n; i++) if (!l[i]) l[i] = l[(i + n - 1) % n] || .1; return l; }, soft = (l, t) => { for (; t; t--) l = l.map((x, i) => (l[(i + n - 1) % n] + 2 * x + l[(i + 1) % n]) / 4); return l; };
    const R0 = ring(top), low = [.128, .116, .104].map(ring), R1 = soft(R0.map((x, i) => Math.max(x, ...low.map(l => l[i])) + .001), 14);
    // rows: down the outside, round the fold and up the inside
    const rows = [...Array.from({ length: 9 }, (_, j) => [j / 8, 0]), [1.03, .0012], [1.045, .0032], [1.03, .0052], [.9, .0062], [.45, .007], [0, .009]], grid = rows.map(([t, inn], j) => R0.map((r0, i) => {
      const az = i / n * 2 * PI, bulge = j < 9 ? .0016 * Math.sin(Math.min(1, Math.max(0, (t - .42) / .58)) * PI) : 0, r = lerp(r0 + .0003, R1[i], smooth(t, 0, .8)) - inn + bulge, z = c.z + Math.cos(az) * r, end = HEMS.end + HEMS.tilt * (z - c.z); return V(c.x + Math.sin(az) * r, lerp(top, end, t), z);
    }));
    const N = grid.map((l, j) => l.map((p, i) => { const a = V().subVectors(l[(i + 1) % n], l[(i + n - 1) % n]), b = V().subVectors(grid[Math.max(0, j - 1)][i], grid[Math.min(rows.length - 1, j + 1)][i]); return a.cross(b).normalize(); }));
    const cloth = R0.map((_, i) => { const az = i / n * 2 * PI, [d, q] = out(az, top), v = V(); if (!q) return N[0][i].clone(); THREE.Triangle.getBarycoord(V(c.x + Math.sin(az) * d, top, c.z + Math.cos(az) * d), ...q.v, bc); q.t.forEach((e, w) => v.addScaledVector(hit.fromBufferAttribute(O, e), bc.getComponent(w))); return v.normalize().multiplyScalar(v.dot(N[0][i]) < 0 ? -1 : 1); });
    for (let j = 0; j < 9; j++) N[j].forEach((v, i) => v.lerp(cloth[i], 1 - smooth(rows[j][0], 0, .7)).normalize()); // the light falls on it as on the cloth above
    const B = [side + 'Leg', side + 'Foot'].map(q => names.indexOf(q));
    for (let i = 0; i < n; i++) {
      const az = (i + .5) / n * 2 * PI; for (let j = 0; j < rows.length - 1; j++) {
        const mid = (grid[j][i].y + grid[j + 1][i].y) / 2, [, q] = out(az, 2 * top - mid), A = [], e = V(); // the cloth as far above the cut as this is below it
        const paint = v => { if (!q) return [0, 0]; const a = q.v; e.set(v.x, 2 * top - v.y, v.z); THREE.Triangle.getBarycoord(e, ...a, bc); return [0, 1].map(d => q.t.reduce((x, y, w) => x + bc.getComponent(w) * comp(U, y, d), 0)); };
        for (const [a, b] of [[j, i], [j + 1, i], [j, i + 1], [j, i + 1], [j + 1, i], [j + 1, i + 1]]) { const v = grid[a][b % n], h = N[a][b % n], w = .22 * smooth(top - v.y, .02, .075); pos.push(v.x / k, v.y / k, v.z / k); nor.push(h.x, h.y, h.z); uv.push(...paint(v)); ji.push(B[0], B[1], 0, 0); jw.push(1 - w, w, 0, 0); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); for (const [name, l, d] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['skinWeight', jw, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(l, d)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); return g;
}

// The lowest that hair grows: elevations seen from the middle of the skull, at angles from the face round to the nape.
const HAIRLINE = [[0, .6], [.75, .5], [1.05, .16], [1.3, -.14], [1.55, -.06], [1.8, -.34], [2.1, -.68], [2.5, -.88], [PI, -.94]];
const NZ = 96, NE = 28;
/** A coat of combed hair right on the scalp, below the strands of a hairstyle, so that no skin shows between them. All in the space of the skin's geometry times `unit`; c is the middle of the skull. */
export function undercoat(key, cut, skin, hair, c, unit) {
  const P = skin.geometry.attributes.position, I = skin.geometry.attributes.skinIndex, W = skin.geometry.attributes.skinWeight, v = V();
  const face = once(`scalp${key}`, () => { // how far out the skull is, by rays from its middle; ears are passed over
    const ix = skin.geometry.index.array, bins = Array.from({ length: NZ }, () => []), ray = new THREE.Ray(V(), V()), hit = V(), R = [], near = [];
    for (let i = 0; i < ix.length; i += 3) { const t = [0, 1, 2].map(q => V().fromBufferAttribute(P, ix[i + q]).multiplyScalar(unit).sub(c)); if (t.every(q => q.y < -.11) || t.some(q => q.length() > .2)) continue; const a = t.map(q => Math.atan2(q.x, q.z)), lo = Math.min(...a), hi = Math.max(...a), wide = hi - lo > 1; for (let b = 0; b < NZ; b++) { const z = b / NZ * 2 * PI - PI; if (wide || (z > lo - .01 && z < hi + .01)) bins[b].push([t, ix[i]]); } }
    for (let b = 0; b < NZ; b++) { const az = b / NZ * 2 * PI - PI; R.push([]); near.push([]); for (let e = 0; e <= 60; e++) { const el = PI / 2 - e / 60 * 2.5; ray.direction.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); let q = 9, who = -1; for (const [t, i] of bins[b]) if (ray.intersectTriangle(...t, false, hit)) { const d = hit.length(); if (d > .05 && d < q) { q = d; who = i; } } R[b].push(q); near[b].push(who); } }
    for (let b = 0; b < NZ; b++) for (let e = 0; e <= 60; e++) if (R[b][e] > 1) { R[b][e] = e ? R[b][e - 1] : .1; near[b][e] = e ? near[b][e - 1] : near[(b + NZ - 1) % NZ][0]; }
    for (let t = 0; t < 14; t++) { const q = R.map(l => l.slice()); for (let b = 0; b < NZ; b++) for (let e = 1; e < 60; e++) { const m = (q[(b + 1) % NZ][e] + q[(b + NZ - 1) % NZ][e] + q[(b + 3) % NZ][e] + q[(b + NZ - 3) % NZ][e] + q[b][e - 1] + q[b][e + 1]) / 6; if (Math.abs(Math.abs(b / NZ * 2 * PI - PI) - 1.65) < .5 && e > 34) R[b][e] = Math.min(q[b][e], m + .0004); } }
    return { R, near };
  });
  const g = once(`coat${key}${cut}`, () => {
    const h = hair.attributes.position, low = Array(NZ).fill(PI / 2), at = (l, u) => { const a = Math.floor(u), f = u - a; return lerp(l[((a % NZ) + NZ) % NZ], l[(((a + 1) % NZ) + NZ) % NZ], f); }, skull = (b, el) => { const e = Math.min(59.99, Math.max(0, (PI / 2 - el) / 2.5 * 60)), i = Math.floor(e); return lerp(face.R[b][i], face.R[b][i + 1], e - i); };
    for (let i = 0; i < h.count; i++) { v.fromBufferAttribute(h, i).multiplyScalar(unit).sub(c); const b = (Math.round((Math.atan2(v.x, v.z) + PI) / (2 * PI) * NZ)) % NZ, el = Math.atan2(v.y, Math.hypot(v.x, v.z)); if (v.length() < skull(b, el) + .045) low[b] = Math.min(low[b], el); }
    const own = low.map((_, b) => { const az = Math.abs(b / NZ * 2 * PI - PI); let i = 1; while (i < HAIRLINE.length - 1 && HAIRLINE[i][0] < az) i++; const [a0, e0] = HAIRLINE[i - 1], [a1, e1] = HAIRLINE[i]; return lerp(e0, e1, smooth(az, a0, a1)); });
    let line = low.map((_, b) => Math.max(own[b], Math.min(low[(b + 1) % NZ], low[b], low[(b + NZ - 1) % NZ]) + .025)); for (let t = 0; t < 3; t++) line = line.map((x, b) => (line[(b + 1) % NZ] + 2 * x + line[(b + NZ - 1) % NZ]) / 4);
    const pos = [], ji = [], jw = [], idx = []; for (let j = 0; j <= NE; j++) for (let b = 0; b <= NZ; b++) { const q = b % NZ, az = q / NZ * 2 * PI - PI, el = lerp(PI / 2, line[q], j / NE), r = skull(q, el) + (j === NE ? -.0015 : j === NE - 1 ? .0012 : .0026), n = face.near[q][Math.min(60, Math.round((PI / 2 - el) / 2.5 * 60))]; pos.push((Math.sin(az) * Math.cos(el) * r + c.x) / unit, (Math.sin(el) * r + c.y) / unit, (Math.cos(az) * Math.cos(el) * r + c.z) / unit); for (let e = 0; e < 4; e++) { ji.push(n < 0 ? 0 : comp(I, n, e)); jw.push(n < 0 ? 0 : comp(W, n, e)); } if (j && b) { const o = j * (NZ + 1) + b, u = o - NZ - 1; idx.push(u - 1, o - 1, u, u, o - 1, o); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
  });
  // combed towards where it is tied, or down from the crown
  const tie = /plaits/.test(cut) ? 'vec3(p.x < 0. ? -.8 : .8, -.5, -.6)' : /tail|braid/.test(cut) ? 'vec3(0., .35, -1.)' : 'vec3(0., 1., -.25)', mid = `vec3(${c.toArray().map(x => x.toFixed(4)).join(',')})`;
  const mat = tailor(new THREE.MeshStandardMaterial({ roughness: .75 }), unit, `vec3 t = normalize(${tie}), q = p - ${mid}, s = normalize(cross(t, vec3(1., .13, .2))), w = cross(t, s); float an = atan(dot(q, s), dot(q, w)), f = 0., far = length(cross(t, normalize(q)));
      for (int i = 0; i < 3; i++) { float n = float(i) * 71. + 57., x = an * n + sin(far * 5. + float(i)) * 1.5, a = floor(x), b = fract(x); f += mix(fract(sin(a * 12.9898 + float(i)) * 43758.5), fract(sin((a + 1.) * 12.9898 + float(i)) * 43758.5), b * b * (3. - 2. * b)) / 3.; }
      diffuseColor.rgb *= mix(.9, .62 + .62 * f, smoothstep(.05, .3, far));`);
  const o = new THREE.SkinnedMesh(g, mat); o.name = 'undercoat'; o.position.copy(skin.position); o.quaternion.copy(skin.quaternion); o.scale.copy(skin.scale); o.bind(skin.skeleton, skin.bindMatrix); return o;
}

/** Mends what clothes are sewn to: the models have neighbouring points that follow different bones, so that a knee or an armpit tears open when it bends. Points are tied to those next to them, over
 *  slits too, a top's sides under the arms go with the chest, and how much each bone pulls is evened out. meshes: worn as one, so a seam between them stays shut; k: metres to a unit. */
export function mend(meshes, k) {
  const at = [], ids = new Map(), of = [], w = [], v = V(), names = [], id = n => { let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; };
  meshes.forEach((m, s) => { const g = m.geometry = m.geometry.clone(), P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight; of[s] = new Int32Array(P.count); for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).multiplyScalar(k); const q = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; let a = ids.get(q); if (a === undefined) { ids.set(q, a = at.length); at.push(v.clone()); w.push(new Map()); for (let c = 0; c < 4; c++) { const f = W.getComponent(i, c); if (f > 0) { const b = id(m.skeleton.bones[I.getComponent(i, c)].name); w[a].set(b, (w[a].get(b) || 0) + f); } } } of[s][i] = a; } });
  meshes.forEach((m, s) => { // scraps that are inside out, and black for it, are turned round
    const g = m.geometry, idx = g.index.array, N = g.attributes.normal, e = V(), f = V(), u = V(); g.setIndex(new THREE.BufferAttribute(idx.slice(), 1)); const to = g.index.array;
    for (let i = 0; i < to.length; i += 3) { const [x, y, z] = [0, 1, 2].map(c => at[of[s][to[i + c]]]); f.subVectors(y, x).cross(e.subVectors(z, x)).normalize(); let q = 0; for (let c = 0; c < 3; c++) q += u.fromBufferAttribute(N, to[i + c]).normalize().dot(f); if (q < -.3) [to[i + 1], to[i + 2]] = [to[i + 2], to[i + 1]]; }
  });
  const n = at.length, near = Array.from({ length: n }, () => new Map()), inBody = new Uint8Array(n), inSleeve = new Uint8Array(n);
  meshes.forEach((m, s) => { const idx = m.geometry.index.array; for (let i = 0; i < idx.length; i += 3) for (let c = 0; c < 3; c++) { const a = of[s][idx[i + c]], b = of[s][idx[i + (c + 1) % 3]]; (m.name === 'knitSleeves' ? inSleeve : inBody)[a] = 1; if (a !== b) { near[a].set(b, (near[a].get(b) || 0) + 1); near[b].set(a, (near[b].get(a) || 0) + 1); } } });
  meshes.forEach((m, s) => { // small holes in the model are patched: round the edge of each, and a triangle at a time across it
    const old = m.geometry.index.array, half = new Set(), on = new Map(), more = []; for (let i = 0; i < old.length; i += 3) for (let c = 0; c < 3; c++) half.add(of[s][old[i + c]] * n + of[s][old[i + (c + 1) % 3]]);
    for (let i = 0; i < old.length; i += 3) for (let c = 0; c < 3; c++) { const i0 = old[i + c], i1 = old[i + (c + 1) % 3], a = of[s][i0], b = of[s][i1]; if (a !== b && !half.has(b * n + a)) { if (!on.has(b)) on.set(b, []); on.get(b).push([a, i1]); } }
    const used = new Set(); for (const first of on.keys()) for (const [to] of on.get(first)) {
      if (used.has(first * n + to)) continue; const loop = [], seen = new Map(); let q = first, long = 0; while (loop.length < 40 && !seen.has(q)) { const e = on.get(q)?.find(([b]) => !used.has(q * n + b)); if (!e) break; seen.set(q, loop.length); loop.push([q, e[1]]); used.add(q * n + e[0]); long += at[q].distanceTo(at[e[0]]); q = e[0]; }
      const ring = seen.has(q) ? loop.slice(seen.get(q)) : []; if (ring.length < 3 || long > .3) continue;
      while (ring.length > 2) { let best = 0, d = 9; ring.forEach((_, i) => { const e = at[ring[(i + ring.length - 1) % ring.length][0]].distanceTo(at[ring[(i + 1) % ring.length][0]]); if (e < d) { d = e; best = i; } }); const L = ring.length, x = ring[(best + L - 1) % L], y = ring[best], z = ring[(best + 1) % L]; more.push(x[1], y[1], z[1]); for (const [a, b] of [[x, y], [y, z], [z, x]]) for (const [e, f] of [[a[0], b[0]], [b[0], a[0]]]) near[e].set(f, (near[e].get(f) || 0) + 1); ring.splice(best, 1); }
    }
    if (more.length) { const all = new (at.length > 65000 ? Uint32Array : old.constructor)(old.length + more.length); all.set(old); all.set(more, old.length); m.geometry.setIndex(new THREE.BufferAttribute(all, 1)); } m.userData.patched = more.length / 3;
  });
  const rim = near.map((m, i) => i).filter(i => [...near[i].values()].some(c => c === 1)), side = i => { let l = 0; for (const [b, f] of w[i]) l += /^Left/.test(names[b]) ? f : /^Right/.test(names[b]) ? -f : 0; return l; }, twins = [];
  { const cell = new Map(), R = .009, key = (x, y, z) => `${x},${y},${z}`, c = p => [p.x, p.y, p.z].map(e => Math.floor(e / R)); for (const i of rim) { const q = key(...c(at[i])); cell.has(q) ? cell.get(q).push(i) : cell.set(q, [i]); }
    for (const i of rim) { const [x, y, z] = c(at[i]); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) for (const j of cell.get(key(x + a, y + b, z + e)) || []) if (j > i && !near[i].has(j) && at[i].distanceTo(at[j]) < R && side(i) * side(j) > -.1) twins.push([i, j]); } } // the two edges of a slit
  const ways = near.map(m => [...m.keys()]); for (const [i, j] of twins) { ways[i].push(j); ways[j].push(i); }
  if (meshes.some(m => m.name === 'knitSleeves')) { // the body of a sweater: how low the sleeve is sewn on, and whatever is under that has nothing to do with the arm
    let pit = 9; for (let i = 0; i < n; i++) if ((inBody[i] && inSleeve[i]) || ways[i].some(j => inBody[i] && inSleeve[j] && !inBody[j])) pit = Math.min(pit, at[i].y);
    const arm = names.map(b => /Arm$|Hand/.test(b)), lost = []; if (pit < 9) for (let i = 0; i < n; i++) if (inBody[i]) { const cap = smooth(at[i].y, pit - .02, pit + .07); let a = 0, rest = 0; for (const [b, f] of w[i]) if (arm[b]) a += f; else rest += f; if (a <= cap) continue; if (rest < .05) { lost.push([i, cap]); continue; } for (const [b, f] of w[i]) w[i].set(b, arm[b] ? f * cap / a : f * (1 - cap) / rest); }
    const todo = new Set(lost.map(l => l[0])); for (let t = 0; todo.size && t < 40; t++) { const got = []; for (const i of todo) { const s = new Map(); let sum = 0; for (const j of ways[i]) if (!todo.has(j) && inBody[j]) for (const [b, f] of w[j]) if (!arm[b]) { s.set(b, (s.get(b) || 0) + f); sum += f; } if (sum > 0) { for (const [b, f] of s) s.set(b, f / sum); got.push([i, s]); } } for (const [i, s] of got) { w[i] = s; todo.delete(i); } }
  }
  for (let t = 0; t < 8; t++) { const was = w.map(m => m); for (let i = 0; i < n; i++) { const l = ways[i]; if (!l.length) continue; const s = new Map(); for (const [b, f] of was[i]) s.set(b, f * .5); for (const j of l) for (const [b, f] of was[j]) s.set(b, (s.get(b) || 0) + f * .5 / l.length); w[i] = s; } }
  { // and between points close to each other in space, if they face the same way: thin triangles would turn over where their corners don't move alike
    const R = .03, cell = new Map(), face = at.map(() => V()), key = (x, y, z) => (x + 200) * 1e6 + (y + 200) * 1e3 + z + 200, c = p => [p.x, p.y, p.z].map(e => Math.floor(e / R)); meshes.forEach((m, s) => { const N = m.geometry.attributes.normal; for (let i = 0; i < N.count; i++) face[of[s][i]].add(v.fromBufferAttribute(N, i)); }); face.forEach(f => f.normalize());
    at.forEach((p, i) => { const q = key(...c(p)); cell.has(q) ? cell.get(q).push(i) : cell.set(q, [i]); });
    const close = at.map((p, i) => { const l = [], [x, y, z] = c(p); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) for (const j of cell.get(key(x + a, y + b, z + e)) || []) { const d = p.distanceToSquared(at[j]), f = face[i].dot(face[j]); if (d < R * R && f > .2) l.push(j, Math.exp(-d / .00034) * f); } return l; });
    for (let t = 0; t < 2; t++) { const was = w.map(m => m); for (let i = 0; i < n; i++) { const l = close[i], s = new Map(); let sum = 0; for (let k = 0; k < l.length; k += 2) { sum += l[k + 1]; for (const [b, f] of was[l[k]]) s.set(b, (s.get(b) || 0) + f * l[k + 1]); } if (sum) { for (const [b, f] of s) s.set(b, f / sum); w[i] = s; } } }
  }
  for (let t = 0; t < 3; t++) for (const [i, j] of twins) { const s = new Map(); for (const q of [i, j]) for (const [b, f] of w[q]) s.set(b, (s.get(b) || 0) + f / 2); w[i] = s; w[j] = new Map(s); }
  const moved = new Set(); if (inSleeve.includes(1)) { // the edge of the armhole is one smooth line, in how it lies and in how it moves
    const hole = rim.filter(i => inBody[i] && Math.abs(at[i].x) > .08 && at[i].y > .2 && rim.length && at.some((q, j) => inSleeve[j] && !inBody[j] && q.distanceTo(at[i]) < .03)), edge = new Set(hole), crest = Math.max(...hole.map(i => at[i].y)), next = new Map(hole.map(i => [i, [...near[i]].filter(([j, c]) => c === 1 && edge.has(j)).map(q => q[0])]));
    const mix = (i, l, f) => { const s = new Map(); for (const [b, g] of w[i]) s.set(b, g * (1 - f)); for (const j of l) for (const [b, g] of w[j]) s.set(b, (s.get(b) || 0) + g * f / l.length); return s; }, by1 = new Set(hole.flatMap(i => ways[i]).filter(j => !edge.has(j) && inBody[j])), by2 = new Set([...by1].flatMap(i => ways[i]).filter(j => !edge.has(j) && !by1.has(j) && inBody[j]));
    for (let t = 0; t < 14; t++) { const got = hole.filter(i => next.get(i).length === 2).map(i => [i, mix(i, next.get(i), .5)]); for (const [i, m] of got) w[i] = m; for (const ring of [by1, by2]) { const g = [...ring].map(i => [i, mix(i, ways[i], .35)]); for (const [i, m] of g) w[i] = m; } if (t < 5) { const to = hole.filter(i => next.get(i).length === 2 && at[i].y < crest - .05).map(i => { const [a, b] = next.get(i); return [i, at[i].clone().lerp(v.addVectors(at[a], at[b]).multiplyScalar(.5), .5)]; }); for (const [i, q] of to) { at[i].copy(q); moved.add(i); } } }
    const ends = rim.filter(i => inSleeve[i] && !inBody[i] && Math.abs(at[i].x) < .24); // how near a point of a sleeve is to the end that is inside the body: there the body's cloth goes in front (seat.js)
    meshes.forEach((m, s) => { if (m.name !== 'knitSleeves' || !ends.length) return; const t = new Float32Array(of[s].length); for (let i = 0; i < t.length; i++) { let d = 9; for (const j of ends) d = Math.min(d, at[of[s][i]].distanceTo(at[j])); t[i] = 1 - smooth(d, .035, .085); } m.geometry.setAttribute('tuck', new THREE.BufferAttribute(t, 1)); });
  }
  if (inSleeve.includes(1)) { // the sleeves are sewn on: their edge goes wherever the cloth of the body next to it goes, and from there it is less and less so
    const body = at.map((_, i) => i).filter(i => inBody[i] && Math.abs(at[i].x) > .08), blend = l => { const s = new Map(); let sum = 0; for (const [j, f] of l) { sum += f; for (const [b, g] of w[j]) s.set(b, (s.get(b) || 0) + f * g); } for (const [b, f] of s) s.set(b, f / sum); return s; };
    const seam = rim.filter(i => inSleeve[i] && !inBody[i]).map(i => { const l = body.map(j => [j, at[i].distanceTo(at[j])]).filter(q => q[1] < .08).sort((a, b) => a[1] - b[1]).slice(0, 4); return l.length ? [i, blend(l.map(([j, d]) => [j, 1 / (d * d + 1e-6)]))] : null; }).filter(Boolean).concat(at.map((_, i) => i).filter(i => inSleeve[i] && inBody[i]).map(i => [i, w[i]]));
    const own = w.slice(); for (const [i, s] of seam) w[i] = s; const edge = new Set(seam.map(q => q[0]));
    if (seam.length) for (let i = 0; i < n; i++) if (inSleeve[i] && !edge.has(i)) { const l = seam.map(([j]) => [j, at[i].distanceTo(at[j])]).filter(q => q[1] < .06); if (!l.length) continue; const d = Math.min(...l.map(q => q[1])), t = 1 - smooth(d, 0, .06), s = blend(l.map(([j, e]) => [j, 1 / (e ** 4 + 1e-8)])); for (const [b, f] of s) s.set(b, f * t); for (const [b, f] of own[i]) s.set(b, (s.get(b) || 0) + f * (1 - t)); w[i] = s; }
  }
  meshes.forEach((m, s) => { const N = of[s].length, by = new Map(m.skeleton.bones.map((b, i) => [b.name, i])), I = new Uint16Array(N * 4), W = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const l = [...w[of[s][i]]].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = l.reduce((a, q) => a + q[1], 0) || 1; l.forEach(([b, f], c) => { I[i * 4 + c] = by.get(names[b]); W[i * 4 + c] = f / sum; }); } m.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); m.geometry.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); });
  if (moved.size) meshes.forEach((m, s) => { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (moved.has(of[s][i])) { const q = at[of[s][i]]; P.setXYZ(i, q.x / k, q.y / k, q.z / k); } });
}

/** Irons a T-shirt: takes the hard folds out of its chest, back and shoulders. The edges of its panels stay where they are, but the neckline is evened out. */
export function iron(mesh, k) {
  const g = mesh.geometry = mesh.geometry.clone(), P = g.attributes.position, idx = g.index.array, ids = new Map(), of = new Int32Array(P.count), at = [], v = V();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).multiplyScalar(k); const q = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; if (!ids.has(q)) { ids.set(q, at.length); at.push(v.clone()); } of[i] = ids.get(q); }
  { // some patches of the model are inside out: turned the right way round, they catch the light like the cloth round them
    const N = g.attributes.normal, e = V(), f = V(), u = V(); for (let i = 0; i < idx.length; i += 3) { const [x, y, z] = [0, 1, 2].map(c => at[of[idx[i + c]]]); f.subVectors(y, x).cross(e.subVectors(z, x)).normalize(); if ([0, 1, 2].every(c => u.fromBufferAttribute(N, idx[i + c]).dot(f) < -.5)) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; }
  }
  const n = at.length, next = Array.from({ length: n }, () => new Map()), start = at.map(p => p.clone()); for (let i = 0; i < idx.length; i += 3) for (let c = 0; c < 3; c++) { const a = of[idx[i + c]], b = of[idx[i + (c + 1) % 3]]; if (a !== b) { next[a].set(b, (next[a].get(b) || 0) + 1); next[b].set(a, (next[b].get(a) || 0) + 1); } }
  const chest = Math.min(1.2, Math.max(...at.map(p => p.y)) - .15), wide = Math.max(...at.filter(p => p.y > chest).map(p => Math.abs(p.x))), rim = next.map(m => [...m].filter(([, c]) => c === 1).map(([b]) => b)), neck = Math.max(...at.map(p => p.y)), near = at.map(p => p.y > neck - .1 && Math.hypot(p.x, p.z) < .115), ways = next.map((m, i) => rim[i].length ? (near[i] && rim[i].length === 2 ? rim[i] : []) : [...m.keys()]), w = at.map((p, i) => ways[i].length ? smooth(p.y, neck - .36, neck - .28) * (1 - smooth(Math.abs(p.x), wide * .6, wide * .82)) : 0); // not the sleeves
  for (let t = 0; t < 28; t++) { const f = t % 2 ? -.515 : .5, was = at.map(p => p.clone()); for (let i = 0; i < n; i++) if (w[i]) { v.set(0, 0, 0); for (const j of ways[i]) v.add(was[j]); at[i].lerp(v.divideScalar(ways[i].length), f * w[i]); } } // there and back, so that it doesn't shrink
  const sum = at.map(() => V()), a = V(), b = V(), facing = () => { for (const q of sum) q.set(0, 0, 0); for (let i = 0; i < idx.length; i += 3) { const [x, y, z] = [0, 1, 2].map(c => of[idx[i + c]]); a.subVectors(at[y], at[x]).cross(b.subVectors(at[z], at[x])); for (const q of [x, y, z]) sum[q].add(a); } for (const q of sum) q.normalize(); };
  facing(); at.forEach((p, i) => { if (!w[i] || (near[i] && rim[i].length)) return; v.subVectors(p, start[i]); p.copy(start[i]).addScaledVector(sum[i], v.dot(sum[i])); }); // only in and out, or the print would shift
  for (let t = 0, bad = 1; bad && t < 12; t++) { bad = 0; for (let i = 0; i < idx.length; i += 3) { const [x, y, z] = [0, 1, 2].map(c => of[idx[i + c]]); if ((!w[x] && !w[y] && !w[z]) || near[x] || near[y] || near[z]) continue; const m = a.subVectors(at[y], at[x]).cross(b.subVectors(at[z], at[x])).clone(), o = a.subVectors(start[y], start[x]).cross(b.subVectors(start[z], start[x])); if (m.dot(o) < .35 * m.length() * o.length()) for (const q of [x, y, z]) if (at[q].distanceTo(start[q]) > 1e-5) { at[q].lerp(start[q], .5); bad++; } } } // nor may a scrap of it turn over
  { // what has an edge inside the cloth, like a slit or a loose scrap, goes where the cloth round it goes
    const moved = at.map((_, i) => i).filter(i => w[i] && !rim[i].length); at.forEach((p, i) => { if (!rim[i].length || near[i] || p.y < neck - .4) return; let t = 1e-9; v.set(0, 0, 0); for (const j of moved) { const d = start[j].distanceToSquared(start[i]); if (d < .0016) { const f = (1 - d / .0016) ** 2 / (d + 1e-5); v.addScaledVector(a.subVectors(at[j], start[j]), f); t += f; } } p.addScaledVector(v, 1 / t); });
  }
  facing();
  for (let i = 0; i < P.count; i++) { const p = at[of[i]]; P.setXYZ(i, p.x / k, p.y / k, p.z / k); }
  const N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const q = of[i]; if (w[q] < .02) continue; v.fromBufferAttribute(N, i).lerp(a.copy(sum[q]).normalize(), w[q]).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  P.needsUpdate = N.needsUpdate = true;
}

/** The ribbed band round the neck of a T-shirt, laid over the edge of its opening. */
function neckband(tee, k) {
  const { position: p, skinIndex: I, skinWeight: W } = tee.geometry.attributes, n = 40, best = Array(n).fill(null); let hi = 0; for (let i = 0; i < p.count; i++) hi = Math.max(hi, p.getY(i) * k); let z0 = 0, z1 = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) * k > hi - .09 && Math.abs(p.getX(i) * k) < .02) { const z = p.getZ(i) * k; z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const cz = (z0 + z1) / 2;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) * k, y = p.getY(i) * k, z = p.getZ(i) * k; if (y < hi - .1) continue; const j = (Math.round(Math.atan2(x, z - cz) / (2 * PI) * n) + n) % n, d = Math.hypot(x, z - cz); if (!best[j] || d < best[j].d) best[j] = { d, y, i }; }
  for (let j = 0; j < n; j++) if (!best[j]) best[j] = best[(j + n - 1) % n] || best[(j + 1) % n];
  let D = best.map(q => q.d), Y = best.map(q => q.y); for (let t = 0; t < 4; t++) [D, Y] = [D, Y].map(l => l.map((x, j) => (l[(j + n - 1) % n] + 2 * x + l[(j + 1) % n]) / 4));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) * k, y = p.getY(i) * k, z = p.getZ(i) * k - cz; if (y < hi - .1) continue; const h = Math.hypot(x, z), u = (Math.atan2(x, z) / (2 * PI) * n + n) % n, d = lerp(D[Math.floor(u) % n], D[(Math.floor(u) + 1) % n], u % 1) + .004; if (h < d) p.setXYZ(i, x * d / h / k, p.getY(i), (z * d / h + cz) / k); } p.needsUpdate = true; // nothing of the shirt shows inside the band
  const T = [], ix = tee.geometry.index.array, ray = new THREE.Ray(), hit = V(); for (let i = 0; i < ix.length; i += 3) { const v = [0, 1, 2].map(c => V().fromBufferAttribute(p, ix[i + c]).multiplyScalar(k)); if (v.some(q => q.y > hi - .12)) T.push(v); }
  const N = 96, shape = i => { const u = i / N * n, az = i / N * 2 * PI, slope = .55 + .35 * Math.cos(az) ** 2; return { u, az, s: Math.sin(az), c: Math.cos(az), cs: Math.cos(slope), sn: Math.sin(slope), d: get(D, u) + .0045, y: get(Y, u) - .0025 }; }, get = (l, u) => { const a = Math.floor(u) % n, f = u - Math.floor(u); return lerp(l[a], l[(a + 1) % n], f); };
  let lift = Array.from({ length: N }, (_, i) => { const q = shape(i); let h = 0; ray.direction.set(q.s * q.sn, q.cs, q.c * q.sn); for (const a of [-.009, -.003, .003, .009]) { const R = q.d + a * q.cs; ray.origin.set(q.s * R, q.y - a * q.sn, cz + q.c * R).addScaledVector(ray.direction, -.02); for (const v of T) if (ray.intersectTriangle(...v, false, hit)) { const e = hit.distanceTo(ray.origin) - .02; if (e < .016) h = Math.max(h, e - (Math.abs(a) > .005 ? 0 : .003)); } } return h; }); // where the shirt would come through it
  lift = lift.map((_, i) => Math.max(...[-2, -1, 0, 1, 2].map(e => lift[(i + e + N) % N]))); for (let t = 0; t < 3; t++) lift = lift.map((x, i) => (lift[(i + N - 1) % N] + 2 * x + lift[(i + 1) % N]) / 4);
  const m = 12, pos = [], uv = [], ji = [], jw = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const { u, s, c, cs, sn, d, y } = shape(i % N), up = lift[i % N], sum = new Map(); for (let e = -2; e < 4; e++) { const q = best[(Math.floor(u) + e + n) % n].i, f = Math.max(0, 1 - Math.abs(e - u % 1) / 3); for (let c = 0; c < 4; c++) { const w = comp(W, q, c) * f; if (w > 0) sum.set(comp(I, q, c), (sum.get(comp(I, q, c)) || 0) + w); } } const l = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4), all = l.reduce((a, b) => a + b[1], 0); while (l.length < 4) l.push([0, 0]);
    for (let j = 0; j <= m; j++) { const g = j / m * 2 * PI, a = Math.cos(g) * .0095, b = Math.sin(g) * .0042 + (Math.sin(g) > -.1 ? up : 0), R = d + a * cs + b * sn; pos.push(s * R / k, (y - a * sn + b * cs) / k, (cz + c * R) / k); uv.push(i / N, j / m); ji.push(...l.map(q => q[0])); jw.push(...l.map(q => q[1] / all)); if (i && j) { const o = i * (m + 1) + j, q = o - m - 1; idx.push(q - 1, q, o - 1, q, o, o - 1); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const TOPS_WITH_BAND = new Set(['tee', 'overalls', 'dress']);
const ribs = () => once('ribs', () => { const t = canvasTex(64, 8, g => { const f = g.createLinearGradient(0, 0, 64, 0); f.addColorStop(0, '#bdbdbd'); f.addColorStop(.5, '#ffffff'); f.addColorStop(1, '#bdbdbd'); g.fillStyle = f; g.fillRect(0, 0, 64, 8); }, true); t.repeat.set(110, 1); return t; });

/** Braces: two strips of cloth from the bib over the shoulders to the back, lying on the shirt; and the buttons at their ends. */
function straps(tee, k, band) {
  const { position: p, skinIndex: I, skinWeight: W } = tee.geometry.attributes, ix = tee.geometry.index.array, T = [], ray = new THREE.Ray(), hit = V(), bc = V(); let hi = 0, nx = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) * k > hi) { hi = p.getY(i) * k; nx = Math.abs(p.getX(i) * k); }
  const q = band.attributes.position; let top = nx + .021; for (let i = 0; i < q.count; i++) top = Math.max(top, Math.abs(q.getX(i) * k) + .0145); // clear of the neckband
  for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]], v = t.map(q => V().fromBufferAttribute(p, q).multiplyScalar(k)); if (v.some(q => q.y > 1) && v.some(q => Math.abs(q.x) < .15)) T.push([t, v]); }
  const O = V(0, 1.16, -.005), cast = (x, a) => { ray.origin.set(x, O.y, O.z); ray.direction.set(0, Math.sin(a), Math.cos(a)); let r = 0, best; for (const q of T) { const v = q[1]; if (Math.min(v[0].x, v[1].x, v[2].x) > x || Math.max(v[0].x, v[1].x, v[2].x) < x) continue; if (ray.intersectTriangle(...v, false, hit)) { const d = hit.distanceTo(ray.origin); if (d > r) { r = d; best = q; } } } return [r, best]; };
  const make = () => ({ pos: [], uv: [], ji: [], jw: [], idx: [] }), A = make(), B = make(), n = 44, half = .0135, thick = .0035;
  const put = (M, v, u, w, on) => { M.pos.push(v.x / k, v.y / k, v.z / k); M.uv.push(u, w); M.ji.push(...on[0]); M.jw.push(...on[1]); };
  const held = (best, x, y, z) => { THREE.Triangle.getBarycoord(V(x, y, z), ...best[1], bc); const m = new Map(); best[0].forEach((q, j) => { for (let c = 0; c < 4; c++) { const w = comp(W, q, c) * bc.getComponent(j); if (w > 0) m.set(comp(I, q, c), (m.get(comp(I, q, c)) || 0) + w); } }); const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), all = l.reduce((a, b) => a + b[1], 0); while (l.length < 4) l.push([0, 0]); return [l.map(q => q[0]), l.map(q => q[1] / all)]; };
  for (const s of [-1, 1]) {
    const line = []; let last;
    for (let i = 0; i <= n; i++) { // from the front, over the top, to the back
      const t = i / n, a = lerp(-.24, PI + .95, t), x = t < .42 ? lerp(.06, top, smooth(t, 0, .42)) : lerp(top, .02, smooth(t, .5, 1)); let r = 0, mid; for (const d of [-half, 0, half]) { const [q, b] = cast(s * (x + d), a); r = Math.max(r, q); if (!d && b) mid = [b, q]; } if (mid) last = held(mid[0], s * x, O.y + Math.sin(a) * mid[1], O.z + Math.cos(a) * mid[1]); line.push({ x: s * x, a, r, on: last });
    }
    const R = line.map(q => q.r); for (let t = 0; t < 3; t++) { const q = R.slice(); for (let i = 1; i < n; i++) R[i] = Math.max(q[i], (q[i - 1] + q[i + 1]) / 2 - .0006); }
    const c = line.map((q, i) => V(q.x, O.y + Math.sin(q.a) * (R[i] + .001), O.z + Math.cos(q.a) * (R[i] + .001))), at0 = A.pos.length / 3; let len = 0;
    line.forEach((q, i) => {
      const along = c[Math.min(n, i + 1)].clone().sub(c[Math.max(0, i - 1)]).normalize(), out = V(0, Math.sin(q.a), Math.cos(q.a)).addScaledVector(along, -V(0, Math.sin(q.a), Math.cos(q.a)).dot(along)).normalize(), side = V().crossVectors(along, out).normalize(); if (i) len += c[i].distanceTo(c[i - 1]);
      for (const [x, y, u] of [[-1, -1, 0], [-1, .55, .04], [-.82, 1, .1], [.82, 1, .9], [1, .55, .96], [1, -1, 1]]) put(A, c[i].clone().addScaledVector(side, x * half).addScaledVector(out, y > 0 ? y * thick : -.004), u, len, q.on);
      if (i) for (let j = 0; j < 5; j++) { const o = at0 + i * 6 + j; A.idx.push(o - 6, o - 5, o, o, o - 5, o + 1); }
      if (i === 2) { const g = new THREE.SphereGeometry(.0085, 14, 8), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), out), v = V(), b0 = B.pos.length / 3; for (let j = 0; j < g.attributes.position.count; j++) { v.fromBufferAttribute(g.attributes.position, j); v.z *= .42; put(B, v.applyQuaternion(turn).add(c[i]).addScaledVector(out, thick), 0, 0, q.on); } B.idx.push(...Array.from(g.index.array, j => j + b0)); }
    });
  }
  return [A, B].map(M => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(M.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(M.uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(M.ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(M.jw, 4)); g.setIndex(M.idx); g.computeVertexNormals(); return g; });
}
/** A length of denim webbing, stitched along both edges. */
const webbing = () => canvasTex(128, 128, (g, w) => { g.fillStyle = '#587c9b'; g.fillRect(0, 0, w, w); for (let y = -w; y < w; y += 4) { g.strokeStyle = 'rgba(20,32,60,.35)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + w); g.stroke(); } g.fillStyle = '#c98f3c'; for (const x of [22, 103]) for (let y = 0; y < w; y += 16) g.fillRect(x, y, 3.4, 10); }, true);

/** Jeans drawn in to the legs. */
const leggings = (jeans, k, at) => reshaped(jeans.geometry, k, v => {
  const s = v.x < 0 ? 'Right' : 'Left', up = at[s + 'UpLeg'], kn = at[s + 'Leg'], ft = at[s + 'Foot'], [a, b] = v.y > kn.y ? [up, kn] : [kn, ft], t = Math.min(1, Math.max(0, (a.y - v.y) / (a.y - b.y))), cx = lerp(a.x, b.x, t), cz = lerp(a.z, b.z, t);
  const f = v.y > kn.y ? lerp(.74, .97, smooth(v.y, kn.y + .05, up.y + .02)) : lerp(.5, .74, smooth(v.y, ft.y + .04, kn.y + .02)); v.x = cx + (v.x - cx) * f; v.z = cz + (v.z - cz) * f;
});

// The bare left leg from just above the knee down (tools/legs.mjs), and where its joints are.
const LEG = { knee: [.1021, .0156, .4164], ankle: [.1174, .0023, .0705], toe: [.1362, .1136, .0151], hip: [.0849, .0232, .7842] }; let LEGS = null;
export function setLegs(scene) {
  let g; scene.traverse(o => { if (o.isMesh) g = o.geometry; }); const { position: P, normal: N, color: C, skinWeight: W } = g.attributes, n = P.count;
  LEGS = { idx: Array.from(g.index.array), p: [], n: [], c: [], w: [] }; for (let i = 0; i < n; i++) { LEGS.p.push(V().fromBufferAttribute(P, i)); LEGS.n.push(V().fromBufferAttribute(N, i).normalize()); LEGS.c.push([0, 1, 2].map(c => comp(C, i, c))); LEGS.w.push([0, 1, 2, 3].map(c => comp(W, i, c))); }
}
export const hasLegs = () => !!LEGS;
/** The left leg fitted to a kid's joints `at`: slim is how thick it is, `sock` how high a sock comes (it stands a little off the skin), and nothing is kept below `low`,
 *  inside a shoe, where it narrows so as not to poke through. */
function leg(at, slim, sock, low) {
  const { hip, knee, ankle, toe } = LEG, d = (q, r) => [q.x - r[0], q.z - r[1]], H = d(at.LeftUpLeg, hip), K = d(at.LeftLeg, knee), A = d(at.LeftFoot, ankle), T = d(at.LeftToeBase, toe), mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t)), keep = [];
  const p = LEGS.p.map((q, i) => {
    const foot = smooth(q.y, .1, .045), up = q.y > knee[2], t = up ? (q.y - knee[2]) / (hip[2] - knee[2]) : Math.max(0, (q.y - ankle[2]) / (knee[2] - ankle[2])), c = up ? mix(knee, hip, t) : mix(ankle, knee, t), m = up ? mix(K, H, t) : mix(A, K, t), f = Math.min(1, Math.max(0, (q.z - ankle[1]) / (toe[1] - ankle[1]))), mf = mix(A, T, f), cf = lerp(ankle[0], toe[0], f), wide = lerp(slim, 1, .55);
    const v = V(lerp(c[0] + m[0] + (q.x - c[0]) * slim, cf + mf[0] + (q.x - cf) * wide, foot), q.y, lerp(c[1] + m[1] + (q.z - c[1]) * slim, q.z + mf[1], foot)), thin = low > 0 ? .3 * smooth(q.y, low + .035, low - .01) : 0; v.x = lerp(v.x, c[0] + m[0], thin); v.z = lerp(v.z, c[1] + m[1], thin); return v.addScaledVector(LEGS.n[i], q.y < sock + .004 ? .0024 * smooth(q.y, sock + .004, sock - .004) : 0);
  });
  for (let i = 0; i < LEGS.idx.length; i += 3) { const t = LEGS.idx.slice(i, i + 3); if (t.some(q => p[q].y > low)) keep.push(...t); } return { p, idx: keep, c: LEGS.c, w: LEGS.w, n: LEGS.n };
}
/** Both sides of something made for the left: points in metres, weights for UpLeg, Leg, Foot and ToeBase. */
function pair({ p, idx, c, w, n }, skeleton, k) {
  const names = skeleton.bones.map(b => b.name), pos = [], nor = [], col = [], ji = [], jw = [], ix = [], used = [...new Set(idx)], to = new Map(used.map((q, i) => [q, i]));
  [['Left', 1], ['Right', -1]].forEach(([S, s], side) => { const b = ['UpLeg', 'Leg', 'Foot', 'ToeBase'].map(q => names.indexOf(S + q)); for (const q of used) { pos.push(s * p[q].x / k, p[q].y / k, p[q].z / k); if (n) nor.push(s * n[q].x, n[q].y, n[q].z); col.push(...c[q]); ji.push(...b); jw.push(...w[q]); } for (let i = 0; i < idx.length; i += 3) { const [x, y, z] = [0, 1, 2].map(e => to.get(idx[i + e]) + side * used.length); ix.push(x, ...(s > 0 ? [y, z] : [z, y])); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); g.setIndex(ix); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g;
}
/** The convex outline of flat points, anticlockwise. */
function outline(l) {
  l = l.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = q => { const o = []; for (const c of q) { while (o.length > 1) { const [a, b] = o.slice(-2); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0) o.pop(); else break; } o.push(c); } o.pop(); return o; }; return [...half(l), ...half(l.reverse())];
}
/** Where a ray from o, inside a convex outline, leaves it. */
const leave = (ring, o, a) => { const dx = Math.cos(a), dy = Math.sin(a); let far = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], ex = q[0] - p[0], ey = q[1] - p[1], det = dx * ey - dy * ex; if (Math.abs(det) < 1e-12) return; const t = ((p[0] - o[0]) * ey - (p[1] - o[1]) * ex) / det, u = ((p[0] - o[0]) * dy - (p[1] - o[1]) * dx) / det; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) far = Math.max(far, t); }); return far; };
/** The way a foot points: { u, w } of a point, across and along it from the ankle, and back again. */
function facing(L, at) {
  const low = L.p.filter(q => q.y < .04), back = Math.min(...low.map(q => q.z)), mean = f => { const l = low.filter(f), v = V(); for (const q of l) v.add(q); return v.divideScalar(l.length); }, heel = mean(q => q.z < back + .03), ball = mean(q => Math.abs(q.z - at.LeftToeBase.z) < .012), d = ball.sub(heel).setY(0).normalize(), O = heel.clone().addScaledVector(d, at.LeftFoot.z - heel.z).setY(0);
  return { to: q => { const x = q.x - O.x, z = q.z - O.z; return V(x * d.z - z * d.x, q.y, x * d.x + z * d.z); }, from: q => V(O.x + q.x * d.z + q.z * d.x, q.y, O.z - q.x * d.x + q.z * d.z) };
}
/** The front of a sock, drawn over the toes. Joins the leg it is given. */
function toecap(L, at, room = .0012) {
  const F = facing(L, at), q = L.p.map(F.to), end = Math.max(...q.filter(v => v.y < .06).map(v => v.z)), M = 34, n = 32, W0 = .068, rows = [];
  for (let i = 0; i <= M; i++) { const z = lerp(W0, end - .0015, 1 - (1 - i / M) ** 1.5), l = []; for (let t = 0; t < L.idx.length; t += 3) { const v = [0, 1, 2].map(c => q[L.idx[t + c]]); if (v[0].y > .12) continue; for (let c = 0; c < 3; c++) { const a = v[c], b = v[(c + 1) % 3]; if ((a.z - z) * (b.z - z) < 0) { const f = (z - a.z) / (b.z - a.z); l.push([lerp(a.x, b.x, f), lerp(a.y, b.y, f)]); } } }
    const ring = outline(l), o = [0, 1].map(c => (Math.min(...ring.map(p => p[c])) + Math.max(...ring.map(p => p[c]))) / 2), off = i ? room * Math.min(1, i / 5) : -.0015; rows.push(Array.from({ length: n }, (_, j) => { const a = j / n * 2 * PI, r = leave(ring, o, a) + off; return V(o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r, z); })); }
  for (let t = 0; t < 5; t++) { const was = rows.map(l => l.map(v => v.clone())); for (let i = 2; i < M; i++) for (let j = 0; j < n; j++) { const m = was[i - 1][j].clone().add(was[i + 1][j]).multiplyScalar(.5), v = rows[i][j]; v.x = lerp(v.x, m.x, .5); v.y = lerp(v.y, m.y, .5); } }
  const last = rows[M], c = V(); for (const v of last) c.add(v); c.divideScalar(n); for (const [f, z] of [[.8, .0026], [.45, .0044], [.02, .005]]) rows.push(last.map(v => v.clone().lerp(c, 1 - f).setZ(last[0].z + z)));
  const base = L.p.length, p = L.p.slice(), idx = [], w = L.w.slice(), col = L.c.slice(), nor = L.n.slice(), a = V(), b = V(), at_ = (i, j) => rows[Math.min(rows.length - 1, Math.max(0, i))][(j + n) % n];
  for (let i = 0; i < L.idx.length; i += 3) { const t = L.idx.slice(i, i + 3); if (t.some(e => q[e].z < W0 + .003 || q[e].y > .12)) idx.push(...t); } // the toes themselves go
  rows.forEach((l, i) => l.forEach((v, j) => { p.push(F.from(v)); col.push([.8, .8, .8]); w.push(L.w[nearest(L, F.from(v))]); a.subVectors(at_(i, j + 1), at_(i, j - 1)).cross(b.subVectors(at_(i + 1, j), at_(i - 1, j))); if (a.lengthSq() < 1e-14) a.set(0, 0, 1); a.normalize(); const o = F.from(V()); nor.push(F.from(a).sub(o).normalize()); if (i) { const e = base + i * n + j, f = base + i * n + (j + 1) % n; idx.push(e - n, f - n, e, e, f - n, f); } }));
  return { p, idx, w, c: col, n: nor };
}
/** The ribbed top of a sock at height y, standing a little off the leg. */
function welt(L, at, y) {
  const n = 40, t = (y - at.LeftFoot.y) / (at.LeftLeg.y - at.LeftFoot.y), O = V(lerp(at.LeftFoot.x, at.LeftLeg.x, t), 0, lerp(at.LeftFoot.z, at.LeftLeg.z, t)), ray = new THREE.Ray(), hit = V(), T = []; for (let i = 0; i < L.idx.length; i += 3) { const v = [0, 1, 2].map(c => L.p[L.idx[i + c]]); if (Math.min(v[0].y, v[1].y, v[2].y) < y && Math.max(v[0].y, v[1].y, v[2].y) > y - .02) T.push(v); }
  const p = L.p.slice(), idx = L.idx.slice(), w = L.w.slice(), c = L.c.slice(), N = L.n.slice(), base = p.length, rows = [[-.0175, -.001, -.5], [-.016, .0012, -.5], [-.013, .0019, 0], [-.004, .0021, 0], [-.0012, .0016, .7], [-.0006, .0004, 1], [-.0006, -.004, 1]];
  rows.forEach(([dy, off, up], i) => { for (let j = 0; j < n; j++) { const a = j / n * 2 * PI, d = V(Math.sin(a), 0, Math.cos(a)); ray.origin.copy(O).setY(y + Math.min(dy, -.003)); ray.direction.copy(d); let r = .02; for (const v of T) if (ray.intersectTriangle(...v, false, hit)) r = Math.max(r, hit.distanceTo(ray.origin)); const v = O.clone().setY(y + dy).addScaledVector(d, r + off); p.push(v); w.push(L.w[nearest(L, v, 1)]); c.push([.8, .8, .8]); N.push(d.clone().setY(up).normalize()); if (i) { const e = base + i * n + j, f = base + i * n + (j + 1) % n; idx.push(e - n, f - n, e, e, f - n, f); } } });
  return { p, idx, w, c, n: N };
}
const nearest = (L, v, high = .16) => { let best = 9, i = 0; for (let q = 0; q < L.p.length; q++) { const p = L.p[q]; if (p.y > high) continue; const d = p.distanceToSquared(v); if (d < best) { best = d; i = q; } } return i; };

/** Sandals made to measure for the left foot L: { shoe, buckle }. A sole of two layers that follows the outline of the foot, a heel piece, and straps that lie over it.
 *  Boys wear fisherman sandals: closed round the toes, with straps woven through a wide one up the middle. */
function sandal(L, at, fisherman) {
  const F = facing(L, at), q = L.p.map(F.to), make = () => ({ p: [], c: [], idx: [] }), shoe = make(), buckle = make(), put = (M, v, c) => { M.p.push(v); M.c.push([c.r, c.g, c.b]); }, C = c => new THREE.Color(c);
  const net = (M, base, rows, cols, flip) => { for (let i = 1; i < rows; i++) for (let j = 1; j < cols; j++) { const o = base + i * cols + j, u = o - cols; M.idx.push(...(flip ? [u - 1, o - 1, u, u, o - 1, o] : [u - 1, u, o - 1, u, o, o - 1])); } }; // rows run along, columns round
  // the sole, layer by layer: [height, how far it stands out, colour]
  { const used = new Set(L.idx), ring = outline([...used].map(i => q[i]).filter(v => v.y < .045).map(v => [v.x, v.z])), mid = [0, 1].map(c => (Math.min(...ring.map(p => p[c])) + Math.max(...ring.map(p => p[c]))) / 2), n = 96, long = 2.4;
    let edge = Array.from({ length: n }, (_, j) => { const a = j / n * 2 * PI, an = Math.atan2(Math.sin(a) * long, Math.cos(a)), r = leave(ring, mid, an); return [mid[0] + Math.cos(an) * r, mid[1] + Math.sin(an) * r]; }); for (let t = 0; t < 4; t++) edge = edge.map((p, j) => p.map((x, c) => (edge[(j + 1) % n][c] + 2 * x + edge[(j + n - 1) % n][c]) / 4));
    const out = edge.map((_, j) => { const a = edge[(j + n - 1) % n], b = edge[(j + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const dark = C('#2b1a10'), cork = C('#a9743f'), top = C('#8b5a33'), LAY = [[-.0205, null, dark], [-.0205, .0035, dark], [-.018, .006, dark], [-.0095, .006, dark], [-.0085, .0048, dark], [-.0085, .0048, cork], [-.001, .0048, cork], [.0005, .0035, cork], [.0005, .0035, top], [.0013, .0015, top], [.0007, null, top]], base = shoe.p.length;
    for (const [y, o, c] of LAY) for (let j = 0; j <= n; j++) { const e = edge[j % n], d = out[j % n]; put(shoe, o === null ? V(lerp(e[0], mid[0], .97), y, lerp(e[1], mid[1], .97)) : V(e[0] + d[0] * o, y, e[1] + d[1] * o), c); } net(shoe, base, LAY.length, n + 1, true); }
  // leather, laid over the foot by rays from inside it
  const H = fisherman ? toecap(L, at, .003) : L, h = H.p.map(F.to), T = []; for (let i = 0; i < H.idx.length; i += 3) { const v = [0, 1, 2].map(c => h[H.idx[i + c]]); if (v.some(e => e.y < .16)) T.push(v); }
  const ray = new THREE.Ray(), hit = V(), reach = (o, d) => { ray.origin.copy(o); ray.direction.copy(d); let r = .01; for (const v of T) if (ray.intersectTriangle(...v, false, hit)) r = Math.max(r, hit.distanceTo(o)); return r; };
  const middle = z => { const l = q.filter(v => v.y < .06 && Math.abs(v.z - z) < .008).map(v => v.x); return l.length ? (Math.min(...l) + Math.max(...l)) / 2 : 0; }, mids = Array.from({ length: 24 }, (_, i) => middle(-.04 + i * .01)), axis = z => { const u = Math.min(22.99, Math.max(0, (z + .04) / .01)), i = Math.floor(u); return lerp(mids[i], mids[i + 1], u - i); };
  const BAND = [[0, -.0015], [0, .55], [.05, .9], [.12, 1], [.31, 1], [.5, 1], [.69, 1], [.88, 1], [.95, .9], [1, .55], [1, -.0015]], WIDE = [[0, -.0015], [0, .6], [.03, 1], ...Array.from({ length: 13 }, (_, i) => [.09 + i * .07, 1]), [.98, .9], [1, .55], [1, -.0015]], hide = C(fisherman ? '#5a3019' : '#7d4220'), edge = C(fisherman ? '#331a0c' : '#4d2611');
  const strip = (N, thick, at_, RIM = BAND) => { const base = shoe.p.length, R = []; for (let i = 0; i <= N; i++) R.push(RIM.map(([v]) => { const [o, d] = at_(i / N, v); return [o, d, reach(o, d)]; }));
    for (let i = 0; i <= N; i++) RIM.forEach(([, h], j) => { const [o, d] = R[i][j]; let s = 0, t = 0; for (let e = -2; e < 3; e++) if (R[i + e]) { s += R[i + e][j][2] * (3 - Math.abs(e)); t += 3 - Math.abs(e); } const r = Math.max(R[i][j][2], s / t) + (h < 0 ? h : h * thick ); put(shoe, o.clone().addScaledVector(d, r), h < .8 ? edge : hide); }); // facing outwards, whichever way round the strap was laid
    const o = base + (N >> 1) * RIM.length + (RIM.length >> 1), e = shoe.p, round = e[o + 1].clone().sub(e[o - 1]), along = e[o + RIM.length].clone().sub(e[o - RIM.length]); net(shoe, base, N + 1, RIM.length, round.cross(along).dot(R[N >> 1][RIM.length >> 1][1]) < 0); };
  const ball = F.to(at.LeftToeBase).z, over = (z, w, lean) => (t, v) => { const a = lerp(-.42, PI + .42, t), Z = z + (v - .5) * w - lean * Math.cos(a); return [V(axis(Z), .014, Z), V(Math.cos(a), Math.sin(a), 0)]; };
  if (fisherman) {
    const end = Math.max(...h.filter(v => v.y < .06).map(v => v.z)), front = end - .034;
    strip(44, .0036, (t, v) => { const az = lerp(-1.45, 1.45, t); return [V(axis(front), lerp(.002, .0165, v), front), V(Math.sin(az), 0, Math.cos(az))]; }, WIDE); // round the toes
    [.034, .0145, -.005, -.0245, -.045].forEach((z, i) => strip(52, i % 2 ? .0056 : .0032, over(ball + z, .0165, [.008, .01, .01, .008, .006][i]))); // over and under the middle one
    strip(64, .0044, (t, v) => { const w = lerp(.021, .014, t), rise = PI / 2 * smooth(t, 0, .3), a = rise + PI / 2 * smooth(t, .55, 1), z = lerp(front, 0, Math.max(0, t - .12) / .88), u = z / front; return [V(axis(z) * Math.min(1, u * 1.6) + (v - .5) * w, lerp(.009, .091, t ** 3), z), V(0, Math.sin(a), Math.cos(a) * (a > PI / 2 ? -1 : 1))]; });
  } else {
    strip(52, .0034, over(ball, .021, .011)); strip(52, .0034, over(ball - .036, .017, .006));
    strip(34, .0042, (t, v) => { const z = lerp(ball + .003, 0, t), w = lerp(.016, .012, t), a = PI / 2 * smooth(t, .35, 1); return [V(axis(z) * (1 - t) + (v - .5) * w, lerp(.012, .091, t * t), z), V(0, Math.cos(a), Math.sin(a))]; }); // up the instep to the ankle strap
  }
  strip(44, .004, (t, v) => { const az = PI + lerp(-1.5, 1.5, t), y = lerp(.003, lerp(.044, .073, Math.cos(az - PI) ** 2), v); return [V(0, y, 0), V(Math.sin(az), 0, Math.cos(az))]; }, WIDE); // the heel piece
  const cuff = (az, v) => { return [V(0, .087 + .006 * Math.cos(az) + (v - .5) * .0125, 0), V(Math.sin(az), 0, Math.cos(az))]; }; strip(48, .0034, (t, v) => cuff(t * 2 * PI, v));
  { const [o, d] = cuff(1.25, .5), p = o.clone().addScaledVector(d, reach(o, d) + .0042), out = d.clone().setY(d.y * .25).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), out), g = mergeGeometries([new THREE.TorusGeometry(.0094, .0013, 8, 4).rotateZ(PI / 4).scale(.95, 1.15, 1), new THREE.CylinderGeometry(.0009, .0009, .014, 6).rotateZ(PI / 2)]); for (let i = 0; i < g.attributes.position.count; i++) put(buckle, V().fromBufferAttribute(g.attributes.position, i).applyQuaternion(turn).add(p), C('#fff')); buckle.idx.push(...g.index.array); }
  for (const M of [shoe, buckle]) { M.p = M.p.map(F.from); M.w = M.p.map(v => L.w[nearest(L, v)]); } return { shoe, buckle };
}
function skinTone(mesh) {
  const c = new THREE.Color('#dfa780'), im = mesh?.material.map?.image, uv = mesh?.geometry.attributes.uv; if (!im || !uv) return mesh?.material.color && !mesh.material.map ? mesh.material.color.clone() : c;
  const S = 256, k = document.createElement('canvas'); k.width = k.height = S; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data, sum = [0, 0, 0], flip = mesh.material.map.flipY; let n = 0;
  for (let i = 0; i < uv.count; i += 3) { const x = Math.floor((uv.getX(i) % 1 + 1) % 1 * S), v = (uv.getY(i) % 1 + 1) % 1, y = Math.min(S - 1, Math.floor((flip ? 1 - v : v) * S)), o = (y * S + x) * 4; for (let q = 0; q < 3; q++) sum[q] += d[o + q]; n++; }
  return c.setRGB(...sum.map(x => x / n / 255), THREE.SRGBColorSpace).multiply(mesh.material.color);
}


/** A gathered skirt from the waist to the knee. Sitting, it lies along the legs, over the knees, and is closed between them. */
const WAIST = .985, HEM = .425;
function skirt(jeans, tee, k, sits, at, legs) {
  const lim = {}; if (sits) { const p = legs.attributes.position; for (let i = 0; i < p.count; i++) { const q = Math.round(p.getY(i) * k / DY), x = Math.abs(p.getX(i) * k), z = p.getZ(i) * k; for (const d of [-1, 0, 1]) { const r = lim[q + d] ||= [0, -1, 1]; r[0] = Math.max(r[0], x); r[1] = Math.max(r[1], z); r[2] = Math.min(r[2], z); } } } // how far the legs reach: out, forward and back
  const reach = (y, c) => { const u = y / DY, a = Math.floor(u); return lerp(lim[a][c], lim[a + 1][c], u - a); };
  const n = 96, m = 22, J = hull(jeans, k), T = hull(tee, k), pos = [], uv = [], ji = [], jw = [], idx = [], on = sewn(tee, k), names = jeans.skeleton.bones.map(b => b.name), id = q => names.indexOf(q), H = id('Hips'), S = id('Spine'), L = id('LeftUpLeg'), R = id('RightUpLeg');
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const t = j / m, y = lerp(WAIST, sits ? .415 : HEM, t), az = (i % n) / n * 2 * PI - PI, c = Math.cos(az), back = smooth(-c, .1, .75), side = Math.abs(Math.sin(az));
    let body = .1; for (let q = .6; q < .85; q += DY) if (!sits || q >= y) body = Math.max(body, J(az, q)); if (sits && y > .82) body = Math.max(.1, J(az, .84)); const waist = (on(az, WAIST)?.r || T(az, WAIST)) + .002, flare = .012 + (sits ? 0 : t * .075 * smooth(t, -.1, .5));
    const fold = Math.sin(az * 13 + Math.sin(az * 3) * 1.3) * .0085 * smooth(t, .02, .8) * (sits ? 1 - back * .8 : 1), r = lerp(waist, Math.max(body, waist * .93) + flare, smooth(t, 0, .4)) + fold; let x = Math.sin(az) * r, z = c * r + AX;
    if (sits && y < .84) { // round each thigh, and down to the seat in between
      const u = Math.min(1, Math.max(0, (at.LeftUpLeg.y - y) / (at.LeftUpLeg.y - at.LeftLeg.y))), lx = lerp(at.LeftUpLeg.x, at.LeftLeg.x, u), lz = lerp(at.LeftUpLeg.z, at.LeftLeg.z, u), w = smooth(-y, -.84, -.68), sx = x < 0 ? -1 : 1, a = Math.abs(az), b = a < .7 ? lerp(-1.25, 0, a / .7) : a > 2.44 ? lerp(PI, PI + 1.25, (a - 2.44) / .7) : (a - .7) / 1.74 * PI;
      const X = sx * Math.max(.002, lx + Math.sin(b) * (Math.sin(b) > 0 ? reach(y, 0) + .013 + t * .012 - lx : lx)), Z = lz + Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** .7 * (Math.cos(b) > 0 ? reach(y, 1) + .014 - lz : lz - reach(y, 2) + .006) - (a < .7 ? (.7 - a) * .1 * smooth(w, .3, 1) : 0) + Math.max(0, fold) * .5; x = lerp(x, X, w); z = lerp(z, Z, w);
    }
    pos.push(x / k, y / k, z / k); uv.push(i / n * 1.25, 1 - t * .62);
    const top = smooth(y, .72, .9), sp = smooth(y, .92, .99) * .6, l = sits ? smooth(x, -.02, .02) : smooth(x, -.07, .07); const cloth = y > .9 && on(az, y); if (cloth) { ji.push(...cloth.bones.map(q => names.indexOf(tee.skeleton.bones[q].name))); jw.push(...cloth.weights); } else { ji.push(H, S, L, R); jw.push(top * (1 - sp), top * sp, (1 - top) * l, (1 - top) * (1 - l)); }
    if (i && j) { const o = j * (n + 1) + i, u = o - n - 1; idx.push(u - 1, o - 1, u, u, o - 1, o); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, v = V(); for (let j = 0; j <= m; j++) { const a = j * (n + 1), b = a + n; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g;
}

/** A belt round the waist, `off` metres off the shirt. */
function girdle(tee, k, off) {
  const T = hull(tee, k), g = new THREE.BufferGeometry(), pos = [], idx = [], ji = [], jw = [], n = 64, on = sewn(tee, k); for (let j = 0; j <= 4; j++) for (let i = 0; i <= n; i++) { const az = i / n * 2 * PI, q = on(az, WAIST), r = (q?.r || T(az, WAIST)) + off + Math.sin(j / 4 * PI) * .004; pos.push(Math.sin(az) * r / k, (WAIST + .014 - j * .007) / k, (Math.cos(az) * r + AX) / k); ji.push(...(q?.bones || [0, 0, 0, 0])); jw.push(...(q?.weights || [1, 0, 0, 0])); if (i && j) { const o = j * (n + 1) + i, u = o - n - 1; idx.push(u - 1, o - 1, u, u, o - 1, o); } } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Printed cotton: little flowers scattered over the ground colour. */
const flowers = (a, b, px) => canvasTex(px, px, (g, w) => {
  g.fillStyle = a; g.fillRect(0, 0, w, w); const r = mulberry32(17), s = w / 512, put = (x, y, q, turn) => { for (const X of [x - w, x, x + w]) for (const Y of [y - w, y, y + w]) { g.save(); g.translate(X, Y); g.rotate(turn); g.fillStyle = b; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(Math.cos(i * 1.2566) * q * .62, Math.sin(i * 1.2566) * q * .62, q * .5, q * .36, i * 1.2566, 0, 7); g.fill(); } g.fillStyle = '#f2c12e'; g.beginPath(); g.arc(0, 0, q * .3, 0, 7); g.fill(); g.restore(); } };
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) put((x + (y % 2) / 2 + .3 + r() * .25) * w / 8, (y + .3 + r() * .25) * w / 8, (11 + r() * 5) * s, r() * 6);
  for (let i = 0; i < 90; i++) { g.fillStyle = b; g.globalAlpha = .7; g.beginPath(); g.arc(r() * w, r() * w, 2 * s, 0, 7); g.fill(); } g.globalAlpha = 1;
}, true);

/** A ribbon tied in a bow, about 10 cm across, facing +z. */
const bow = () => once('bow', () => {
  const strip = (pts, w0, w1) => { const pos = [], uv = [], idx = [], c = new THREE.CatmullRomCurve3(pts), n = 18; for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t), w = w0 + (w1 - w0) * Math.sin(t * PI); for (const s of [-1, 0, 1]) { pos.push(p.x, p.y + s * w, p.z + (s ? 0 : .002)); uv.push(t, s * .5 + .5); } if (i) for (const q of [0, 1]) { const o = i * 3 + q; idx.push(o - 3, o, o - 2, o - 2, o, o + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const out = []; for (const s of [-1, 1]) {
    out.push(strip([V(0, 0, 0), V(s * .022, .008, .016), V(s * .05, .013, .012), V(s * .056, .011, 0), V(s * .046, .008, -.008), V(s * .02, .004, -.005), V(0, 0, 0)], .005, .019));
    out.push(strip([V(0, 0, .002), V(s * .012, -.022, .008), V(s * .02, -.045, .004), V(s * .032, -.07, .007)], .007, .01));
  }
  const knot = new THREE.SphereGeometry(.0095, 12, 10); knot.scale(1, 1.1, .8); knot.translate(0, 0, .005); out.push(knot); return mergeGeometries(out);
});

const plaited = g => g.attributes.free; // 1 on the hair of the two braids
/** Lays the loose ends of a bow on the hair, so they hang over it and not through it. each(put): calls put with every point of the hair, in the space the bow is in. loose: on untied hair they follow the head down as well. */
function drape(o, each, loose) {
  o.updateMatrix(); const g = o.geometry = o.geometry.clone(), p = g.attributes.position, inv = o.matrix.clone().invert(), v = V(), near = []; each(q => { v.copy(q).applyMatrix4(inv); if (Math.abs(v.x) < .045 && v.y > -.1 && v.y < .012 && v.z > -.07) near.push(v.x, v.y, v.z); });
  for (const from of [57, 171]) { // the two ends, 19 rows of three; the loops and the knot stay as they are
    const h = Array.from({ length: 19 }, (_, i) => { const m = from + i * 3 + 1, y = p.getY(m), x = Math.max(-.02, Math.min(.02, p.getX(m))); let z = -9; for (let j = 0; j < near.length; j += 3) if (Math.abs(near[j + 1] - y) < .007 && Math.abs(near[j] - x) < .016) z = Math.max(z, near[j + 2]); return z + (loose ? .0075 : .004); });
    for (let i = 1; i < 19; i++) if (h[i] < -1) h[i] = h[i - 1]; const s = h.map((_, i) => { let z = -9; for (let d = -2; d < 3; d++) z = Math.max(z, h[Math.min(18, Math.max(0, i + d))] - Math.abs(d) * .0012); return z; });
    for (let i = 0; i < 19; i++) for (let c = 0; c < 3; c++) { const q = from + i * 3 + c, z = p.getZ(q); p.setZ(q, Math.max(lerp(z, s[i], loose && s[i] > -1 ? smooth(i, 1, 6) : 0), s[i]) + (c === 1 ? .001 : 0)); }
  }
  p.needsUpdate = true; g.computeVertexNormals(); return g;
}

/** Two braids, made from the model with one, whose strands run from the hairline to its tip: they are parted in the middle and swept round
 *  the head to the side they grow on, and each side gets a copy of the braid. */
export function twoBraids(scene, unit, neck) {
  const out = scene.clone(); let m; out.traverse(o => { if (o.isSkinnedMesh) m = o; }); const g = m.geometry, p = g.attributes.position, idx = g.index.array, n = p.count, up = Int32Array.from({ length: n }, (_, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < idx.length; i += 3) { up[f(idx[i])] = f(idx[i + 1]); up[f(idx[i + 1])] = f(idx[i + 2]); }
  const v = V(), at = i => v.fromBufferAttribute(p, i).multiplyScalar(unit), rows = {}, top = neck + .12, knot = V(0, neck + .115, -.12), far = new Float32Array(n), root = new Float32Array(n), hangs = i => at(i).z < -.122;
  for (let i = 0; i < n; i++) {
    if (hangs(i)) { const q = rows[Math.round(v.y / .02)] ||= [0, 0, 0]; q[0] += v.x; q[1] += v.z; q[2]++; } // the braid's middle at each height
    else { const d = v.distanceTo(knot), k = f(i); if (d > far[k]) { far[k] = d; root[k] = v.x; } }
  }
  const mid = y => { const u = y / .02, a = Math.floor(u), get = q => { const r = rows[q] || rows[Object.keys(rows).map(Number).reduce((s, t) => Math.abs(t - q) < Math.abs(s - q) ? t : s)]; return [r[0] / r[2], r[1] / r[2]]; }, A = get(a), B = get(a + 1); return [lerp(A[0], B[0], u - a), lerp(A[1], B[1], u - a)]; };
  const keep = [], tail = []; for (let i = 0; i < idx.length; i += 3) { const t = [idx[i], idx[i + 1], idx[i + 2]]; (t.some(hangs) ? tail : keep).push(...t); }
  const pick = (list, free, put) => {
    const map = new Map(), q = new THREE.BufferGeometry(), ix = list.map(i => { if (!map.has(i)) map.set(i, map.size); return map.get(i); }), from = [...map.keys()];
    for (const [name, A] of Object.entries(g.attributes)) { const a = new Float32Array(from.length * A.itemSize); from.forEach((i, j) => { for (let k = 0; k < A.itemSize; k++) a[j * A.itemSize + k] = comp(A, i, k); }); q.setAttribute(name, new THREE.BufferAttribute(a, A.itemSize)); }
    q.setAttribute('free', new THREE.BufferAttribute(new Float32Array(from.length).fill(free), 1)); const P = q.attributes.position; from.forEach((i, j) => { put(at(i), i); P.setXYZ(j, v.x / unit, v.y / unit, v.z / unit); }); q.setIndex(ix); return q;
  };
  const end = Math.atan2(BRAID.x, BRAID.z), reach = Math.hypot(BRAID.x, BRAID.z), sweep = (v, i) => {
    const k = f(i), s = root[k] < 0 ? -1 : 1, w = smooth(1 - v.distanceTo(knot) / far[k], .1, .97), z = v.z - .004; let az = Math.atan2(v.x * s, z); if (az < -1) az += 2 * PI; const r = lerp(Math.hypot(v.x, z), reach, w ** 3), a = lerp(az, end, w * (az > end ? 1 : w));
    v.set(s * Math.sin(a) * r, v.y + (neck + BRAID.y - knot.y) * w ** 1.5, Math.cos(a) * r + .004 * (1 - w));
  };
  const side = s => v => { const [mx, mz] = mid(v.y), d = Math.max(-.012, top - v.y), slim = lerp(.6, .9, smooth(d, 0, .05)), x = Math.max(-.03, Math.min(.03, v.x - mx)) * slim, z = Math.max(-.03, Math.min(.03, v.z - mz)) * slim; v.set(s * (BRAID.x + .006 + d * .2) + x, neck + BRAID.y - d * .62, BRAID.z - d * .2 + z); };
  const under = v => { const x = v.x, y = v.y - neck - .098, z = v.z - .01, r = Math.hypot(x / .084, y / .087, z / .098), q = Math.min(1, .985 / r); v.set(x * q, neck + .098 + y * q, .01 + z * q); }; // the old lie of the hair, pressed flat, covers the back of the head
  m.geometry = mergeGeometries([pick(keep, 0, sweep), pick(keep, 0, under), pick(tail, 1, side(1)), pick(tail, 1, side(-1))]); return out;
}
export const BRAID = { x: .074, y: .03, z: -.045 }; // where they start, from the top of the neck

// ---- gym shoes: Soviet "kedy", navy canvas edged in beige, with a red line round cream rubber
// The pieces of the models' shoes, told apart by the colour they come in (0-255).
const PIECES = [['canvas', 2, 2, 2], ['line', 2, 2, 3], ['tongue', 1, 2, 2], ['cap', 134, 136, 128], ['stitches', 127, 122, 107], ['sole', 121, 116, 105], ['bumper', 134, 131, 116], ['eyelets', 204, 198, 179], ['laces', 156, 152, 146]], TAPE = 9;
/** The shoes with `ked` at each point: across from the middle of the shoe (outwards), up from the ground under it, along from the ankle, and the piece it is part of. Tape is sewn along the edges of the eyelet strips. */
function kedy(shoes, k) {
  const g = shoes.geometry.clone(), P = g.attributes.position, C = g.attributes.color, n = P.count, ix = Array.from(g.index.array), at = [], side = [], piece = [];
  for (let i = 0; i < n; i++) { const c = [0, 1, 2].map(e => comp(C, i, e) * 255); let best = 1e9; PIECES.forEach(([, ...q], e) => { const d = q.reduce((t, x, f) => t + (x - c[f]) ** 2, 0); if (d < best) { best = d; piece[i] = e; } }); side[i] = P.getX(i) < 0 ? -1 : 1; at.push(V(Math.abs(P.getX(i)) * k, P.getY(i) * k, P.getZ(i) * k)); }
  const sole = at.filter((_, i) => piece[i] === 5 || piece[i] === 1), z0 = Math.min(...sole.map(v => v.z)), z1 = Math.max(...sole.map(v => v.z)), mid = (a, b) => { const l = sole.filter(v => v.z >= a && v.z <= b).map(v => v.x); return (Math.min(...l) + Math.max(...l)) / 2; }, xa = mid(z0, z0 + .02), xb = mid(z1 - .03, z1), turn = Math.atan2(xb - xa, z1 - z0 - .025), cs = Math.cos(turn), sn = Math.sin(turn);
  const u = at.map(v => (v.x - xa) * cs - (v.z - z0) * sn), w = at.map(v => (v.x - xa) * sn + (v.z - z0) * cs), N = 14, len = Math.max(...w); let low = Array(N + 1).fill(9); at.forEach((v, i) => { const e = w[i] / len * N; for (const q of [Math.floor(e), Math.ceil(e)]) if (q >= 0 && q <= N) low[q] = Math.min(low[q], v.y); });
  const under = x => { const e = Math.min(N - 1e-3, Math.max(0, x / len * N)), q = Math.floor(e); return lerp(low[q], low[q + 1], e - q); };
  // pieces of canvas that hang together: the largest is the shoe itself, the others are the eyelet strips and the strip up the heel
  const root = at.map((_, i) => i), f = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; }, seen = new Map(), first = at.map((v, i) => { const id = [side[i], piece[i], ...v.toArray().map(x => Math.round(x * 2e4))].join(); if (!seen.has(id)) seen.set(id, i); return seen.get(id); });
  for (let t = 0; t < ix.length; t += 3) if (!piece[ix[t]]) { const [a, b, c] = [0, 1, 2].map(e => f(first[ix[t + e]])); root[b] = a; root[f(c)] = f(a); }
  const groups = new Map(); for (let t = 0; t < ix.length; t += 3) if (!piece[ix[t]]) { const e = f(first[ix[t]]); if (!groups.has(e)) groups.set(e, []); groups.get(e).push(t); }
  const strips = [...groups.values()].map(l => ({ l, z: l.map(t => w[ix[t]]) })).map(q => ({ ...q, lo: Math.min(...q.z), hi: Math.max(...q.z) }));
  const main = [1, -1].map(sd => strips.filter(q => side[ix[q.l[0]]] === sd).reduce((a, b) => !a || b.l.length > a.l.length ? b : a, null)), nor = g.attributes.normal, dir = i => { const v = V().fromBufferAttribute(nor, i).normalize(); v.x *= side[i]; return v; };
  for (const q of strips) if (!main.includes(q) && (q.hi < .045 || (q.lo < .04 && q.hi > .17))) for (const t of q.l) for (let e = 0; e < 3; e++) piece[ix[t + e]] = TAPE; // the edging, and the strip up the heel
  // the shoe itself comes up through the tongue in places: down with it there
  const T = new Map(); piece.forEach((q, i) => { if (q === 2) { const e = Math.round(w[i] / .012) + side[i] * 100, l = T.get(e) || [9, -9]; T.set(e, [Math.min(l[0], u[i]), Math.max(l[1], u[i])]); } });
  const moved = new Set(main.flatMap(q => q ? q.l.flatMap(t => [ix[t], ix[t + 1], ix[t + 2]]) : [])), push = i => { const e = T.get(Math.round(w[i] / .012) + side[i] * 100), v = at[i]; return e && w[i] > .06 && dir(i).y > .2 && u[i] > e[0] - .004 && u[i] < e[1] + .004 ? .006 : 0; };
  for (const i of moved) { const d = push(i); if (d) at[i].addScaledVector(dir(i), -d); }
  // tape along the outer edges of the eyelet strips
  const pos = [], nn = [], ji = [], jw = [], kd = [], add = [], piped = at.filter((_, i) => piece[i] === TAPE), M = 8, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, all = [];
  for (const q of strips) if (!main.includes(q) && q.lo > .04 && q.hi > .17) {
    const count = new Map(); for (const t of q.l) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const i = first[ix[t + a]], j = first[ix[t + b]], id = i < j ? i + '_' + j : j + '_' + i; count.set(id, count.has(id) ? null : [i, j]); }
    const next = new Map(); for (const e of count.values()) if (e) next.set(...e);
    while (next.size) { let i = next.keys().next().value; const l = [i]; while (next.has(i)) { const j = next.get(i); next.delete(i); i = j; l.push(i); }
      const far = l.map(i => !piped.some(v => v.distanceToSquared(at[i]) < .0045 ** 2)), from = Math.max(0, far.findIndex((x, i) => x && !far[(i + far.length - 1) % far.length])), run = []; let best = [];
      for (let e = 0; e < l.length; e++) { const q = (from + e) % l.length; if (far[q]) run.push(l[q]); if (!far[q] || e === l.length - 1) { if (run.length > best.length) best = run.slice(); run.length = 0; } } if (best.length > 5) all.push(best); }
  }
  for (const l of all) {
    const out = V(u[l[l.length >> 1]] < 0 ? -1 : 1, .5, 0).normalize(); let c = l.map(i => at[i].clone().addScaledVector(out, .0006)); for (let t = 0; t < 2; t++) c = c.map((v, i) => i && i < c.length - 1 ? v.clone().multiplyScalar(2).add(c[i - 1]).add(c[i + 1]).multiplyScalar(.25) : v);
    const curve = new THREE.CatmullRomCurve3(c), K = l.length * 2, base = n + pos.length / 3, sd = side[l[0]];
    for (let i = 0; i <= K; i++) { const t = i / K, e = t * (l.length - 1), q = Math.round(e), o = curve.getPoint(t), along = curve.getTangent(t), B = along.clone().cross(out).normalize(), N = B.clone().cross(along).normalize(), src = l[q];
      for (let j = 0; j < M; j++) { const a = j / (M - 1) * 2 * PI, x = Math.cos(a), y = Math.sin(a), v = o.clone().addScaledVector(B, x * .0021).addScaledVector(N, y * .0017), m = B.clone().multiplyScalar(x).addScaledVector(N, y).normalize(); pos.push(sd * v.x / k, v.y / k, v.z / k); nn.push(sd * m.x, m.y, m.z); for (let b = 0; b < 4; b++) { ji.push(comp(SI, src, b)); jw.push(comp(SW, src, b)); } kd.push(e * .006, 0, x * .0024, TAPE); }
      if (i) for (let j = 1; j < M; j++) { const a = base + i * M + j, b = a - M; add.push(...(sd < 0 ? [b - 1, b, a - 1, b, a, a - 1] : [b - 1, a - 1, b, b, a - 1, a])); } }
  }
  const down = new Float32Array(n + pos.length / 3), ked = new Float32Array(n * 4), P2 = new Float32Array(n * 3), N2 = new Float32Array(n * 3), J2 = new Uint16Array(n * 4), W2 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { if (piece[i] === 2) at[i].addScaledVector(dir(i), .0015); ked.set([u[i], at[i].y - under(w[i]), w[i], piece[i]], i * 4); P2.set([side[i] * at[i].x / k, at[i].y / k, at[i].z / k], i * 3); down[i] = -nor.getY(i); N2.set([nor.getX(i), nor.getY(i), nor.getZ(i)], i * 3); for (let b = 0; b < 4; b++) { J2[i * 4 + b] = comp(SI, i, b); W2[i * 4 + b] = comp(SW, i, b); } }
  const both = (a, b, T = Float32Array) => { const o = new T(a.length + b.length); o.set(a); o.set(b, a.length); return o; }, o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(both(P2, pos), 3)); o.setAttribute('normal', new THREE.BufferAttribute(both(N2, nn), 3)); o.setAttribute('ked', new THREE.BufferAttribute(both(ked, kd), 4)); o.setAttribute('skinIndex', new THREE.BufferAttribute(both(J2, ji, Uint16Array), 4)); o.setAttribute('skinWeight', new THREE.BufferAttribute(both(W2, jw), 4)); o.setAttribute('kdown', new THREE.BufferAttribute(down, 1)); o.setIndex([...ix, ...add]);
  return o;
}
const KEDY = ['#1b2350', '#1b2350', '#222226', '#6b2024', '#2f4a3a'];
/** What they are made of, by piece. All the relief (weave, diamonds, ribs, tread) is worked out in the shader and fades with distance before it can shimmer. */
function kedyLook(colour) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 }), base = THREE.Material.prototype.onBeforeCompile;
  m.onBeforeCompile = function (s) {
    base.call(this, s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ked; attribute float kdown; centroid varying vec4 vKed; centroid varying float vDown;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKed = ked; vDown = kdown;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      centroid varying vec4 vKed; centroid varying float vDown; float kH = 0., kDeep = 0., kRough = .9;
      float wave(float x){ return .5 + .5 * cos(x * 6.28318); } float seen(float x){ return smoothstep(.4, .15, fwidth(x)); }`).replace('#include <map_fragment>', `{
      float u = vKed.x, h = vKed.y, w = vKed.z, au = abs(u); int id = int(vKed.w + .5);
      const vec3 BEIGE = ${rgb('#dcae88')}, RUBBER = ${rgb('#e6dfcb')}, RED = ${rgb('#c22a20')}; vec3 c = RUBBER; kRough = .6;
      if ((id == 5 || id == 6) && vDown > .75) id = 1; // the underside
      float along = w > .195 ? .195 + .045 * atan(w - .195, au) : w < .05 ? .05 - .04 * atan(.05 - w, au) : w; // round the edge of the sole
      if (id == 0 || id == 2 || id == 9) { // cloth
        vec2 q = vec2(w + u * .6, h + u * .3) * 640.; float s = min(seen(q.x), seen(q.y)); kRough = .95; kH = mix(.5, .5 + .5 * cos(q.x * 6.28318) * cos(q.y * 6.28318), s); kDeep = .0005;
        c = id == 0 ? (gl_FrontFacing ? ${rgb(colour)} : BEIGE) : BEIGE; c *= .8 + .4 * kH;
        if (id == 0 && u < -.012 && gl_FrontFacing) { // the round badge at the ankle
          vec2 b = vec2(w - .052, h - .112) / .0165; float d = length(b); if (d < 1.) { kRough = .6; c = RUBBER; float ring = smoothstep(.06, .0, abs(d - .86)), ball = max(smoothstep(.07, 0., abs(length(b - vec2(-.2, .12)) - .36)), smoothstep(.07, 0., abs(length(b - vec2(.24, -.14)) - .36))); kH = max(ring, ball); kDeep = .0008; c *= .84 + .16 * kH; } }
      } else if (id == 1 && h > .018) { c = RED; }
      else if (id == 1) { // the tread: chevrons inside a plain rim
        float a = (w + abs(fract(u / .022) - .5) * .018) / .0085, s = seen(a) * smoothstep(.0, .3, 1.); float bar = smoothstep(.15, .75, wave(a)); vec2 e = vec2(au / (.034 + .012 * smoothstep(.1, .19, w)), 0.); float rim = smoothstep(.9, .94, e.x); kH = mix(.6, max(bar, rim), s); kDeep = .0016; c = RUBBER * vec3(.8, .74, .62) * (.55 + .5 * kH); kRough = .8;
      } else if (id == 5) { vec2 q = vec2(along + h, along - h) / .0062; float s = min(seen(q.x), seen(q.y)); kH = mix(.6, smoothstep(.0, .35, min(1. - wave(q.x + .5), 1. - wave(q.y + .5))), s); kDeep = .0007; c *= .82 + .2 * kH; }
      else if (id == 6) { float q = along / .0058, s = seen(q); kH = mix(.6, smoothstep(.05, .5, wave(q)), s); kDeep = .0016; c *= .74 + .28 * kH; }
      else if (id == 3) { float q = w / .0034, s = seen(q); kH = mix(.6, wave(q), s); kDeep = .0005; c *= .88 + .13 * kH; }
      else if (id == 7) { c = vec3(.62); kRough = .35; }
      else if (id == 8) { c = BEIGE * 1.05; kRough = .95; float q = (w + h) * 700.; kH = mix(.5, wave(q), seen(q)); c *= .86 + .2 * kH; }
      else if (id == 4) { c = BEIGE; }
      diffuseColor.rgb = c; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kRough;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (kDeep > 0.) { vec3 X = dFdx(-vViewPosition), Y = dFdy(-vViewPosition), A = cross(Y, normal), B = cross(normal, X); float D = dot(X, A); vec3 G = sign(D) * (dFdx(kH) * A + dFdy(kH) * B) * kDeep; float g = length(G) / max(abs(D), 1e-20); G *= min(1., .9 / max(g, 1e-4)); vec3 t = abs(D) * normal - G; if (dot(t, t) > 1e-20) normal = normalize(t); }`);
  };
  m.customProgramCacheKey = () => 'kedy' + colour; return m;
}

/** Adds what the look asks for. model: posed at rest; at: where its joints are; head: the group hats hang from, `inHead` metres to a unit of it round `skull`. */
export function wear({ look, model, build, at, key, bones, rest, head, skull, inHead, mats, own }) {
  const part = {}; model.traverse(o => { if (o.isMesh) part[o.name] = o; }); const { unit, size } = build, k = unit / size, { a, b } = look, { tee, jeans, shoes, knit } = part, J = Object.fromEntries(Object.entries(at).map(([n, v]) => [n, v.clone().divideScalar(size)]));
  const keep = (id, f) => look.lite ? once('mat' + id, f) : (x => (own.push(x), x))(f()), std = o => new THREE.MeshStandardMaterial({ roughness: .92, side: THREE.DoubleSide, ...o });
  const add = (name, geo, mat, like) => { const o = new THREE.SkinnedMesh(geo, mat); o.name = name; o.position.copy(like.position); o.quaternion.copy(like.quaternion); o.scale.copy(like.scale); like.parent.add(o); o.bind(like.skeleton, like.bindMatrix); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };
  const cutOut = (o, code) => { o.material = tailor(o.material.clone(), k, code); own.push(o.material); const d = tailor(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), k, code); own.push(d); o.customDepthMaterial = d; };
  const top = look.top, barefoot = look.socks === 'bare', socks = look.socks === 'none' || barefoot ? '' : look.socks, // '' with plain ones or none
    sandals = !!LEGS && look.shoes === 'sandals', rolled = !!LEGS && top !== 'dress' && (socks || sandals);

  if (COATS.includes(top)) { // winter
    const out = wearWinter({ look, k, J, key, braid: BRAID, part, add, keep, bones, rest, at, size, mats, own, kit: { reshaped, leg, toecap, pair, hasLegs, hull: m => hull(m, k), AX, belt: off => girdle(tee, k, off), skirt: sits => skirt(jeans, tee, k, sits, J, once(`legs${key}`, () => leggings(jeans, k, J))) } });
    ribbons(); return out;
  }
  if (shoes && !sandals) { const c = KEDY[look.driver === true ? 0 : (look.seed || 0) % KEDY.length]; shoes.geometry = once(`kedy${key}`, () => kedy(shoes, k)); shoes.material = once('kedy' + c, () => kedyLook(c)); }
  const band = tee && TOPS_WITH_BAND.has(top) && once(`neck${key}`, () => neckband(tee, k)), trim = top === 'dress' ? a : b; if (band) add('neckband', band, keep('neckband' + trim, () => std({ color: trim, map: ribs() })), tee);
  if (top === 'dress') {
    const print = keep(`print${a}${b}`, () => std({ map: flowers(a, b, look.lite ? 256 : 512) }));
    tee.material = print; cutOut(tee, `if (p.y < ${(WAIST - .012).toFixed(3)}) discard;`);
    add('skirt', once(`skirt${key}${!look.stands}`, () => skirt(jeans, tee, k, !look.stands, J, once(`legs${key}`, () => leggings(jeans, k, J)))), print, jeans);
    const belt = once(`belt${key}`, () => girdle(tee, k, .002));
    add('belt', belt, keep('belt' + b, () => std({ color: b })), tee);
  }
  if (top === 'overalls') {
    const T = hull(tee, k), D = hull(jeans, k);
    const g = once(`bib${key}`, () => reshaped(tee.geometry, k, ((N => (v, i) => { // the shirt again, a little further out, and drawn in to the jeans below the waist
      const az = Math.atan2(v.x, v.z - AX), w = smooth(-v.y, -1.02, -.87), out = .0055; v.addScaledVector(N.t.fromBufferAttribute(N.n, i), out); if (w && v.y < 1.03) { const r = Math.hypot(v.x, v.z - AX), to = (D(az, Math.min(v.y, .85)) + .007) / Math.max(.02, r), f = lerp(1, Math.min(1, to), w); v.x *= f; v.z = (v.z - AX) * f + AX; }
    })({ n: tee.geometry.attributes.normal, t: V() }))));
    const bib = add('bib', g, mats.denim, tee), seam = 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .3, .08), .75 * step(.45, fract((p.x + p.y) * 160.)));';
    cutOut(bib, `
      bool front = p.z > .015; float half_ = mix(.078, .098, smoothstep(1.15, 1.0, p.y)), topY = front ? 1.155 : 1.045;
      bool body = p.y < topY && (ax < half_ || p.y < mix(1.0, .965, smoothstep(.1, .16, ax))); if (p.y < .815 || !body) discard;
      if ((abs(p.y - topY + .007) < .0011 || (p.y > 1.0 && abs(ax - half_ + .007) < .0011) || abs(p.y - .955) < .0011 || abs(p.y - .985) < .0011)) { ${seam} }
      if (front) { vec2 q = vec2(ax, p.y - 1.075); if (ax < .045 && abs(q.y) < .04 && (ax > .0432 || abs(q.y) > .0382 || abs(q.y - .026) < .0009)) { ${seam} } }`);
    const [web, studs] = once(`straps${key}`, () => straps(tee, k, band)); add('straps', web, keep('web', () => { const t = webbing(); t.repeat.set(1, 24); return std({ map: t, color: mats.denim.color }); }), tee); add('studs', studs, keep('brass', () => new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .9, roughness: .3 })), tee);
    cutOut(tee, 'if (p.y < .985 || (p.z > .015 && p.y < 1.145 && ax < mix(.078, .098, smoothstep(1.15, 1.0, p.y)) - .012)) discard;');
  }
  if (top === 'cardigan') {
    tee.material = keep('under', () => std({ color: '#e9e4d6' }));
    cutOut(tee, 'if (p.z < .0 || ax > .085 || p.y < .85) discard;');
    { // sitting folds the two layers through each other at the belly, so there the shirt is drawn as if it lay deeper, and the knit always covers it
      const m = tee.material, cut = m.onBeforeCompile; m.onBeforeCompile = q => { cut(q); q.vertexShader = q.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 deep = projectionMatrix * vec4(mvPosition.xyz * (1. + .03 * smoothstep(1.22, 1.13, vRest.y) / max(.1, length(mvPosition.xyz))), 1.); gl_Position.z = deep.z / deep.w * gl_Position.w; }`); };
      const id = m.customProgramCacheKey(); m.customProgramCacheKey = () => id + 'deep';
    }
    cutOut(knit, `
      float gap = p.z > 0. && p.y > .0 ? .012 + .05 * smoothstep(1.08, 1.27, p.y) : -1.; if (ax < gap) discard;
      if (p.z > 0. && ax < gap + .019) { diffuseColor.rgb = ${rgb(a)} * (.42 + .3 * abs(sin(p.y * 520.))); float r = distance(vec2(p.x, mod(p.y, .062)), vec2(gap + .0095, .031)); if (p.x > 0. && p.y < 1.12 && r < .0066) diffuseColor.rgb = r < .0022 && r > .001 ? vec3(.05) : ${rgb(b)}; }`);
  }
  const bare = top === 'dress' || rolled;
  if (bare) { // legs under a dress, or socks below rolled-up jeans
    const dress = top === 'dress', to = socks ? .31 : barefoot ? 0 : dress ? .185 : .36, tone = once(`tone${key}`, () => skinTone(part.arms || part.skin)), plain = rgb('#ece6d8');
    const L = once(`leg${key}${to}${sandals}`, () => { const l = leg(J, build.hand ? .82 : .95, to, sandals ? -1 : .1), s = to && (dress || socks) ? welt(l, J, to) : l; const F = facing(l, J), d = F.from(V(0, 0, 1)).sub(F.from(V())); return Object.assign(sandals && to ? toecap(s, J) : s, { turn: d.x / d.z }); });
    // s runs down the leg and on along the foot, as the rounds of a knitted sock do
    const code = `${dress ? '' : 'if (p.y > .34) discard; '}if (p.y < ${to.toFixed(3)}) { float an = atan(p.z - .01, ax - ${J.LeftLeg.x.toFixed(3)}) / 6.2832 + .5, along = p.z + ${L.turn.toFixed(3)} * (ax - ${J.LeftFoot.x.toFixed(3)}), front = max(0., along - .03), h = p.y - .06 - 1.2 * front * smoothstep(.15, .08, p.y); vec3 A = ${rgb(a)}, B = ${rgb(b)}, c = ${plain}; ${
      socks === 'stripes' ? 'c = fract(h / .044) < .5 ? A : B;' : socks ? 'if (p.y > .1) { vec2 q = vec2(abs(fract(an * 6.) - .5) * 14., abs(mod(h, .085) - .0425) / .0042); q = floor(q); if (q.y < 7. && ((abs(q.x - q.y) < 1.5 && q.x + q.y > 1.) || q.x + q.y < 1.)) c = A; if (q.y == 9.) c = B; } else if (along > .14) c = A;' : ''}
      ${socks ? `if (p.y > ${(to - .022).toFixed(3)}) c = A;` : ''} c *= p.y > .09 ? .82 + .18 * abs(sin(an * 230.)) : .84 + .16 * abs(sin(p.x * 1100.)); diffuseColor.rgb = c / max(vColor.rgb, vec3(.05)); }${dress ? ` else if (p.y > .5) diffuseColor.rgb = ${rgb(b)} / max(vColor.rgb, vec3(.05));` : ''}`; // under a dress, short leggings
    const legs = add('legs', once(`legs${key}${to}${sandals}`, () => pair(L, shoes.skeleton, k)), keep(`legs${code}${k}${key}`, () => tailor(std({ color: tone.clone().multiplyScalar(1.25), roughness: to > .3 ? .85 : .62, vertexColors: true }), k, code)), shoes);
    if (sandals) {
      const [sole, brass] = once(`sandal${key}${to}`, () => { const { shoe, buckle } = sandal(L, J, !build.hand); return [pair(shoe, shoes.skeleton, k), pair(buckle, shoes.skeleton, k)]; });
      add('buckles', brass, keep('brass', () => new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .9, roughness: .3 })), shoes); shoes.geometry = sole; shoes.material = keep('sandals', () => std({ vertexColors: true, roughness: .58 }));
    }
    if (top === 'dress') jeans.visible = false; else { legs.name = 'socks'; cutOut(jeans, `if (p.y < .215) discard; if (p.y < .262) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .62), .55) * (p.y > .258 ? .45 : 1.); }`); }
  }

  if (jeans && top !== 'dress' && !rolled) {
    const denim = jeans.material, line = `p.y - ${(HEMS.end + .02).toFixed(4)} - ${HEMS.tilt.toFixed(3)} * (p.z - ${J.LeftFoot.z.toFixed(4)})`;
    add('hems', once(`hems${key}`, () => hems(jeans, k)), once(`hem${denim.uuid}${k}`, () => tailor(denim.clone(), k, `float h = ${line}, an = atan(p.z - ${J.LeftFoot.z.toFixed(4)}, ax - ${J.LeftFoot.x.toFixed(4)}) * 34.; diffuseColor.rgb *= 1. - .22 * smoothstep(.0035, .0, abs(h)); if (abs(h) < .0008 && fract(an) < .68) diffuseColor.rgb = vec3(.62, .36, .12); diffuseColor.rgb *= 1. + .35 * smoothstep(-.015, -.021, h);`)), jeans);
    const cut = `if (p.y < ${HEMS.cut.toFixed(3)}) discard;`; jeans.material = once(`cut${denim.uuid}${k}`, () => tailor(denim.clone(), k, cut)); jeans.customDepthMaterial = once(`cutdepth${k}`, () => tailor(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), k, cut));
  }

  function pin(geo, mat, p, parent = head) { const o = new THREE.Mesh(geo, mat); o.position.copy(p); o.castShadow = o.receiveShadow = true; o.name = 'ribbon'; parent.add(o); return o; }
  ribbons();
  // ribbons, hung on the head in the hats' space
  function ribbons() {
  const hair = part.hair, hatted = (look.hat || 'helmet') !== 'none', silk = c => keep('silk' + c, () => std({ color: c, roughness: .45 }));
  if (look.ribbon && look.ribbon !== 'none' && hair) {
    const P = hair.geometry.attributes.position, free = plaited(hair.geometry), v = V(), get = i => v.fromBufferAttribute(P, i).multiplyScalar(unit).sub(skull).divideScalar(inHead);
    if (look.ribbon === 'bows') {
      let tied = 0; for (let i = 0; i < P.count; i += 3) if (!free && get(i).z < -.145) tied++;
      const tie = o => own.push(drape(o, put => { for (let i = 0; i < P.count; i++) put(get(i)); }, !free && tied <= 60));
      if (free) for (const s of [-1, 1]) { const c = V(s * BRAID.x, BRAID.y - .012, BRAID.z).multiplyScalar(size * build.head).add(at.Head).sub(skull).divideScalar(inHead), o = pin(bow(), silk(b), c.add(V(s * .017, -.004, -.004))); o.rotation.y = s * 1.25; tie(o); }
      else if (tied > 60 && !hatted) { // where the ponytail or the braid leaves the head
        let y = -9; for (let i = 0; i < P.count; i++) if (get(i).z < -.112 && v.z > -.128 && Math.abs(v.x) < .03) y = Math.max(y, v.y); const o = pin(bow(), silk(b), V(0, y + .004, -.124)); o.quaternion.setFromUnitVectors(V(0, 0, 1), V(0, .5, -.86).normalize()); o.rotateZ(PI); o.scale.setScalar(1.2); tie(o);
      } else if (tied > 60) { // at the very start of the tail, close under the back of the hat
        const y = EDGE[look.hat || 'helmet'](PI) - .016; let z = 0; for (let i = 0; i < P.count; i++) if (Math.abs(get(i).y - y) < .008 && Math.abs(v.x) < .025) z = Math.min(z, v.z); const o = pin(bow(), silk(b), V(0, y, z - .003)); o.quaternion.setFromUnitVectors(V(0, 0, 1), V(0, .25, -.97).normalize()); o.rotateZ(PI); o.scale.setScalar(1.2); tie(o);
      } else if (!hatted) { const d = V(.62, .74, .25).normalize(); let r = 0; for (let i = 0; i < P.count; i += 2) { get(i); const l = v.length(); if (v.dot(d) > l * .985) r = Math.max(r, l); } const o = pin(bow(), silk(b), d.clone().multiplyScalar(r + .002)); o.quaternion.setFromUnitVectors(V(0, 0, 1), d); tie(o); }
    } else if (!hatted) { // the band goes over the crown from ear to ear, on top of the hair
      const n = 40, r = new Float32Array(n + 1), span = 1.78, lean = -.12; for (let i = 0; i < P.count; i++) { get(i); const zz = v.z - .022 - v.y * lean; if (Math.abs(zz) > .014 || free?.getX(i)) continue; const t = Math.atan2(v.x, v.y), j = Math.round((t / span + 1) / 2 * n); if (j >= 0 && j <= n) r[j] = Math.max(r[j], Math.hypot(v.x, v.y)); }
      for (let j = 0; j <= n; j++) if (!r[j]) r[j] = .086; for (let q = 0; q < 3; q++) { const s = r.slice(); for (let j = 0; j <= n; j++) r[j] = Math.max(s[j] * .985, (s[Math.max(0, j - 1)] + s[j] + s[Math.min(n, j + 1)]) / 3); }
      const pos = [], idx = [], m = 8; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = (j / n * 2 - 1) * span, u = i / m * 2 * PI, R = r[j] + .0015 + Math.cos(u) * .002, y = Math.cos(t) * R, w = .0105 * (1 - .45 * Math.abs(j / n * 2 - 1) ** 3); pos.push(Math.sin(t) * R, y, .022 + y * lean + Math.sin(u) * w); if (i && j) { const o = j * (m + 1) + i, q = o - m - 1; idx.push(q - 1, q, o - 1, q, o, o - 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); own.push(g); pin(g, silk(b), V());
    }
  }
  }
  if (look.beads) { // wooden beads, lying on whatever is worn
    const g = once(`beads${key}${top}${a}${b}`, () => { // rays from inside the chest find where a string round the neck would lie
      const T = [], O = V(0, 1.2, J.Neck.z + .012), ray = new THREE.Ray(O.clone(), V()), hit = V(), out = []; for (const o of (top === 'knit' || top === 'flannel' ? [knit, part.collar, part.skin] : [tee, part.skin, band && { geometry: band, visible: true }])) if (o && (o.visible || o === tee)) { const p = o.geometry.attributes.position, ix = o.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const v = [0, 1, 2].map(c => V().fromBufferAttribute(p, ix[i + c]).multiplyScalar(k)); if (v.every(q => q.y > 1.14 && q.y < 1.37 && Math.abs(q.x) < .17)) T.push(v); } }
      let line = []; for (let i = 0; i < 90; i++) { const az = i / 90 * 2 * PI, c = Math.cos(az), up = c > 0 ? lerp(1.22, .64, smooth(c, 0, 1)) : lerp(1.22, 1.08, smooth(-c, 0, 1)); ray.direction.set(Math.sin(az) * Math.cos(up), Math.sin(up), c * Math.cos(up)); let r = 0; for (const v of T) if (ray.intersectTriangle(...v, false, hit)) r = Math.max(r, hit.distanceTo(O)); line.push([r || .1, ray.direction.clone()]); }
      line = line.map(([r, d], i) => { let q = 0; for (let e = -2; e < 3; e++) q += line[(i + e + 90) % 90][0]; return d.multiplyScalar(Math.max(r, q / 5) + .0025).add(O); }); const curve = new THREE.CatmullRomCurve3(line, true), n = Math.round(curve.getLength() / .0082);
      for (let i = 0; i < n; i++) { const p = curve.getPointAt(i / n); if (top === 'cardigan' && p.y < 1.29 && (p.z < 0 || Math.abs(p.x) > .015 + .05 * smooth(p.y, 1.08, 1.27))) continue; const s = new THREE.SphereGeometry(i % 4 ? .0036 : .005, 10, 8), C = new THREE.Color(i % 4 ? a : b); s.translate(p.x, p.y, p.z); const col = new Float32Array(s.attributes.position.count * 3); for (let j = 0; j < col.length; j += 3) col.set([C.r, C.g, C.b], j); s.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.push(s); } return mergeGeometries(out); });
    const hang = new THREE.Group(); hang.quaternion.copy(rest.Spine2).invert(); hang.position.copy(at.Spine2).negate().applyQuaternion(hang.quaternion); bones.Spine2.add(hang); const o = pin(g, keep('beads', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 })), V(), hang); o.name = 'beads'; o.scale.setScalar(size);
  }
}

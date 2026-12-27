// More to wear for the skinned kids: a summer dress, dungarees, a cardigan, bows, a hairband, patterned socks, sandals and beads.
// Garments are cut from the shirts and jeans the models come with, in the rest pose, so they bend with the body. Lengths are in metres on a kid of size 1.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp, mulberry32 } from './sim.js';
import { canvasTex } from './assets.js';
import { EDGE } from './hats.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const comp = (a, i, c) => a[['getX', 'getY', 'getZ', 'getW'][c]](i);
const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
/** What each of the new tops is worn with: which of the model's own shirts it needs. */
export const TOPS = { dress: ['tee'], overalls: ['tee'], cardigan: ['tee', 'knit'] };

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

/** Irons a T-shirt: takes the hard folds out of its chest, back and shoulders. The edges of its panels stay where they are, but the neckline is evened out. */
export function iron(mesh, k) {
  const g = mesh.geometry = mesh.geometry.clone(), P = g.attributes.position, idx = g.index.array, ids = new Map(), of = new Int32Array(P.count), at = [], v = V();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).multiplyScalar(k); const q = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; if (!ids.has(q)) { ids.set(q, at.length); at.push(v.clone()); } of[i] = ids.get(q); }
  { // some patches of the model are inside out: turned the right way round, they catch the light like the cloth round them
    const N = g.attributes.normal, e = V(), f = V(), u = V(); for (let i = 0; i < idx.length; i += 3) { const [x, y, z] = [0, 1, 2].map(c => at[of[idx[i + c]]]); f.subVectors(y, x).cross(e.subVectors(z, x)).normalize(); if ([0, 1, 2].every(c => u.fromBufferAttribute(N, idx[i + c]).dot(f) < -.5)) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; }
  }
  const n = at.length, next = Array.from({ length: n }, () => new Map()), start = at.map(p => p.clone()); for (let i = 0; i < idx.length; i += 3) for (let c = 0; c < 3; c++) { const a = of[idx[i + c]], b = of[idx[i + (c + 1) % 3]]; if (a !== b) { next[a].set(b, (next[a].get(b) || 0) + 1); next[b].set(a, (next[b].get(a) || 0) + 1); } }
  const wide = Math.max(...at.filter(p => p.y > 1.2).map(p => Math.abs(p.x))), rim = next.map(m => [...m].filter(([, c]) => c === 1).map(([b]) => b)), neck = Math.max(...at.map(p => p.y)), near = at.map(p => p.y > neck - .1 && Math.hypot(p.x, p.z) < .115), ways = next.map((m, i) => rim[i].length ? (near[i] && rim[i].length === 2 ? rim[i] : []) : [...m.keys()]), w = at.map((p, i) => ways[i].length ? smooth(p.y, neck - .36, neck - .28) * (1 - smooth(Math.abs(p.x), wide * .6, wide * .82)) : 0); // not the sleeves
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

// A leg by height: half its width, and how far it reaches forward and back from the line through the joints.
const LEG = [[.62, .056, .058, .058], [.52, .051, .053, .053], [.455, .0455, .048, .045], [.42, .0445, .049, .041], [.385, .041, .044, .041], [.34, .042, .039, .049], [.29, .0405, .037, .05], [.24, .035, .034, .043], [.19, .029, .03, .034], [.15, .026, .028, .029], [.12, .0255, .028, .028], [.075, .025, .028, .027], [.035, .016, .018, .017]];
/** How much of the leg goes with the foot at each height: the ankle bends as the shoe does. */
function ankle(shoes, k) {
  const { position: P, skinIndex: I, skinWeight: W } = shoes.geometry.attributes, foot = shoes.skeleton.bones.map(b => /Foot|Toe/.test(b.name)), bins = {}; for (let i = 0; i < P.count; i++) { const e = bins[Math.round(P.getY(i) * k / .02)] ||= [0, 0]; for (let c = 0; c < 4; c++) if (foot[comp(I, i, c)]) e[0] += comp(W, i, c); e[1]++; }
  return y => { const u = y / .02, a = Math.floor(u), g = q => bins[q] ? bins[q][0] / bins[q][1] : q > 4 ? 0 : 1; return lerp(g(a), g(a + 1), u - a); };
}
/** Both legs, modelled round the joints, from inside the clothes down into the shoes. sock: how high it comes; it stands a little off the skin. */
function shins(jeans, shoes, k, at, sock, thick, down = .075) {
  const names = jeans.skeleton.bones.map(b => b.name), pos = [], ji = [], jw = [], idx = [], n = 28, ys = []; for (let y = .62; y > down; y -= .0125) ys.push(y); if (sock > down) ys.push(sock + .0015, sock - .0015); ys.sort((a, b) => b - a);
  const bend = ankle(shoes, k);
  for (const S of ['Left', 'Right']) {
    const up = at[S + 'UpLeg'], kn = at[S + 'Leg'], ft = at[S + 'Foot'], base = pos.length / 3, id = [S + 'UpLeg', S + 'Leg', S + 'Foot'].map(q => names.indexOf(q));
    ys.forEach((y, j) => {
      let q = 0; while (q < LEG.length - 2 && LEG[q + 1][0] > y) q++; const u = Math.min(1, Math.max(0, (LEG[q][0] - y) / (LEG[q][0] - LEG[q + 1][0]))), e = u * u * (3 - 2 * u) * .5 + u * .5, f = [1, 2, 3].map(c => lerp(LEG[q][c], LEG[q + 1][c], e) * thick + (y < sock ? .0022 : 0)), [a, b] = y > kn.y ? [up, kn] : [kn, ft], t = (a.y - y) / (a.y - b.y), cx = lerp(a.x, b.x, t), cz = lerp(a.z, b.z, t), th = smooth(y, kn.y - .05, kn.y + .05), fo = (1 - th) * bend(y);
      for (let i = 0; i <= n; i++) { const g = i / n * 2 * PI, c = Math.cos(g); pos.push((cx + Math.sin(g) * f[0]) / k, y / k, (cz + c * (c > 0 ? f[1] : f[2])) / k); ji.push(...id, 0); jw.push(th, 1 - th - fo, fo, 0); if (i && j) { const o = base + j * (n + 1) + i, p = o - n - 1; idx.push(p - 1, o - 1, p, p, o - 1, o); } }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, v = V(); for (let a = 0; a < N.count; a += n + 1) { const b = a + n; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } return g;
}

/** The colour of a model's arms, for skin that has no texture of its own. */

// A foot from heel to toe: where along it, half its width, the underside and the top. The second list ends in a sock's round toe.
const FOOT = [[-.0448, .0001, .0275, .0285], [-.0445, .004, .02, .036], [-.043, .013, .012, .05], [-.038, .0215, .006, .062], [-.028, .027, .003, .078], [-.012, .0295, .002, .096], [.01, .0305, .002, .102], [.028, .031, .002, .093], [.046, .032, .004, .077], [.07, .034, .004, .06], [.095, .037, .003, .046], [.118, .039, .002, .036], [.136, .0385, .002, .029]];
const BARE = [...FOOT, [.147, .036, .003, .024], [.154, .028, .006, .019], [.157, .01, .01, .014], [.1575, .0001, .0118, .0122]], SOCKED = [...FOOT, [.152, .0365, .002, .026], [.167, .031, .002, .0235], [.177, .0225, .004, .02], [.182, .012, .007, .016], [.1835, .003, .011, .013], [.1838, .0001, .0118, .0122]];
const TOES = [[-.0245, .0118, .131, .184], [-.0045, .0082, .134, .183], [.0095, .0076, .13, .175], [.0222, .0072, .122, .165], [.0335, .0074, .112, .152]]; // to the side, half its width, root, tip
/** Sandals with the feet in them: { foot, shoe, buckle }. The shoe is a sole of two layers, a heel piece and straps that lie over the foot. */
function sandal(shoes, legs, k, at, socked) {
  const names = shoes.skeleton.bones.map(b => b.name), bend = ankle(shoes, k), axis = z => at.LeftFoot.x + .003 + z * .085, id = S => ['Leg', 'Foot', 'ToeBase'].map(q => names.indexOf(S + q));
  const make = () => ({ pos: [], col: [], idx: [] }), foot = make(), shoe = make(), buckle = make(), put = (M, x, y, z, c) => { M.pos.push(x, y, z); M.col.push(c.r, c.g, c.b); }, C = c => new THREE.Color(c), white = C('#fff');
  const net = (M, base, rows, cols) => { for (let i = 1; i < rows; i++) for (let j = 1; j < cols; j++) { const o = base + i * cols + j, p = o - cols; M.idx.push(p - 1, p, o - 1, p, o, o - 1); } }; // rows run along, columns round
  const n = 32, skew = (u, z, by = .03) => z - by * smooth(u, -.012, .036) * smooth(z, .1, .15) * (socked ? .8 : 1), fat = socked ? .0018 : 0;
  { const L = socked ? SOCKED : BARE, curve = new THREE.CatmullRomCurve3(L.map(q => V(q[1], q[2], q[3]))), along = new THREE.CatmullRomCurve3(L.map(q => V(q[0], 0, 0))), N = 64;
    for (let i = 0; i <= N; i++) { const q = curve.getPoint(i / N), z = along.getPoint(i / N).x, h = q.z - q.y; for (let j = 0; j <= n; j++) { const t = j / n * 2 * PI, c = Math.cos(t), e = Math.sin(t), up = e > 0, u = Math.sign(c) * Math.abs(c) ** (up ? .9 : .6) * Math.max(0, q.x) * (1 + fat / .03); put(foot, axis(z) + u, q.y + h * .36 + (up ? e ** .95 * (h * .64 + fat) : -((-e) ** .6) * h * .36), skew(u, z), white); } } net(foot, 0, N + 1, n + 1); }
  const T = [], tri = a => V(...foot.pos.slice(a * 3, a * 3 + 3)), solid = from => { for (let i = from; i < foot.idx.length; i += 3) T.push([0, 1, 2].map(c => tri(foot.idx[i + c]))); }; solid(0);
  if (!socked) for (const [u, w, z0, z1] of TOES) {
    const base = foot.pos.length / 3, first = foot.idx.length, N = 16, m = 16; for (let i = 0; i <= N; i++) { const t = i / N, tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .74) / .26) ** 2)), pad = .9 + .1 * Math.cos((t - .74) * 7), z = lerp(z0, z1, t), R = w * pad * tip + 1e-5, cy = lerp(.0195, .0105, smooth(t, 0, .75)); for (let j = 0; j <= m; j++) { const g = j / m * 2 * PI; put(foot, axis(z) + u + Math.cos(g) * R, cy + Math.sin(g) * R * (Math.sin(g) > 0 ? .92 : .8), z, white); } } net(foot, base, N + 1, m + 1); solid(first);
    const b = foot.pos.length / 3, nail = new THREE.SphereGeometry(1, 12, 8), p = nail.attributes.position, L = z1 - z0; for (let i = 0; i < p.count; i++) put(foot, axis(z1) + u + p.getX(i) * w * .58, .0105 + w * .78 + p.getY(i) * .0014 - p.getZ(i) * .0016, z1 - w * .72 + p.getZ(i) * w * .56, C('#ffe9e2')); for (const q of nail.index.array) foot.idx.push(q + b);
  }
  // the sole, layer by layer: [height, how far it stands out, colour]
  { const W = [[-.052, 0], [-.05, .012], [-.043, .0225], [-.03, .03], [-.01, .0335], [.02, .034], [.05, .0355], [.085, .041], [.115, .0445], [.14, .0435], [.16, .0405], [.176, .034], [.187, .0235], [.193, .011], [.1945, 0]], line = new THREE.CatmullRomCurve3(W.map(q => V(q[1], 0, q[0]))), m = 40, ring = []; for (let i = 0; i <= m; i++) { const q = line.getPoint(i / m); ring.push([Math.max(0, q.x), q.z]); } for (let i = m - 1; i > 0; i--) ring.push([-ring[i][0], ring[i][1]]); ring.push(ring[0]);
    const dark = C('#2b1a10'), cork = C('#a9743f'), top = C('#8b5a33'), LAY = [[-.0205, -.06, dark], [-.0205, -.0025, dark], [-.018, 0, dark], [-.0095, 0, dark], [-.0085, -.0012, dark], [-.0085, -.0012, cork], [.0005, -.0012, cork], [.002, -.0025, cork], [.002, -.0025, top], [.0028, -.0045, top], [.0022, -.06, top]], base = shoe.pos.length / 3;
    for (const [y, out, c] of LAY) for (const [u, z] of ring) { const f = Math.hypot(u, z < 0 ? Math.min(0, z + .015) : Math.max(0, z - .15)) || 1, a = Math.max(0, 1 + out / f), zz = z < 0 ? -.015 : .15, inner = out < -.05, Z = inner ? lerp(z, .07, .02) : z < -.015 || z > .15 ? zz + (z - zz) * a : z, U = inner ? 0 : u * a; put(shoe, axis(Z) + U, y + .007 * smooth(Z, .13, .2) * smooth(-y, 0, .02), skew(U, Z, .013), c); }
    net(shoe, base, LAY.length, ring.length); for (let i = shoe.idx.length - (LAY.length - 1) * (ring.length - 1) * 6; i < shoe.idx.length; i += 3) [shoe.idx[i + 1], shoe.idx[i + 2]] = [shoe.idx[i + 2], shoe.idx[i + 1]]; }
  // leather, laid over the foot by rays from inside it
  const own = T.length; { const p = legs.attributes.position, ix = legs.index.array; for (let i = 0; i < ix.length; i += 3) { const v = [0, 1, 2].map(c => V().fromBufferAttribute(p, ix[i + c]).multiplyScalar(k)); if (v[0].x > 0 && v.every(q => q.y < .15)) T.push(v); } }
  const ray = new THREE.Ray(), hit = V(), reach = (o, d, of = T.length) => { ray.origin.copy(o); ray.direction.copy(d); let q = .012; for (let i = 0; i < of; i++) { const v = T[i]; if (ray.intersectTriangle(...v, false, hit)) q = Math.max(q, hit.distanceTo(o)); } return q; };
  const BAND = [[0, -.0015], [0, .55], [.05, .9], [.12, 1], [.5, 1], [.88, 1], [.95, .9], [1, .55], [1, -.0015]], WIDE = [[0, -.0015], [0, .6], [.03, 1], ...Array.from({ length: 13 }, (_, i) => [.09 + i * .07, 1]), [.98, .9], [1, .55], [1, -.0015]], hide = C('#7d4220'), edge = C('#4d2611');
  const strip = (N, thick, at_, of, RIM = BAND) => { const base = shoe.pos.length / 3, cols = RIM.length, R = []; for (let i = 0; i <= N; i++) R.push(RIM.map(([v]) => { const [o, d] = at_(i / N, v); return [o, d, reach(o, d, of)]; }));
    for (let i = 0; i <= N; i++) RIM.forEach(([, h], j) => { const [o, d] = R[i][j]; let q = 0, t = 0; for (let e = -2; e < 3; e++) if (R[i + e]) { q += R[i + e][j][2] * (3 - Math.abs(e)); t += 3 - Math.abs(e); } const r = Math.max(R[i][j][2], q / t) + (h < 0 ? h : h * thick), p = o.clone().addScaledVector(d, r); put(shoe, p.x, p.y, p.z, h < .8 ? edge : hide); }); net(shoe, base, N + 1, cols); };
  const over = (z, w, lean = 0) => (t, v) => { const a = lerp(-.42, PI + .42, t), Z = z + (v - .5) * w - lean * Math.cos(a); return [V(axis(Z), .017, skew(Math.cos(a) * .036, Z)), V(Math.cos(a), Math.sin(a), 0)]; };
  strip(36, .0028, over(.117, .021, .003)); strip(36, .0028, over(.083, .017, .002));
  strip(26, .0042, (t, v) => { const z = lerp(.12, .038, t), w = lerp(.016, .012, t); return [V(axis(z) + (v - .5) * w, .012, z), V(0, 1, 0)]; }, own); // up the instep
  strip(44, .0042, (t, v) => { const az = PI + lerp(-1.5, 1.5, t), e = lerp(-.75, lerp(.42, .92, Math.cos(az - PI) ** 2), v); return [V(axis(0), .03, 0), V(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e))]; }, own, WIDE); // the heel piece
  const cuff = (az, v) => { const e = .82 - .1 * Math.cos(az) + (v - .5) * .24; return [V(axis(0), .045, 0), V(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e))]; }; strip(48, .0034, (t, v) => cuff(t * 2 * PI, v));
  { const [o, d] = cuff(1.25, .5), p = o.clone().addScaledVector(d, reach(o, d) + .0042), out = d.clone().setY(d.y * .25).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), out), g = mergeGeometries([new THREE.TorusGeometry(.0094, .0013, 8, 4).rotateZ(PI / 4).scale(.95, 1.15, 1), new THREE.CylinderGeometry(.0009, .0009, .014, 6).rotateZ(PI / 2)]), v = V(); for (let i = 0; i < g.attributes.position.count; i++) { v.fromBufferAttribute(g.attributes.position, i).applyQuaternion(turn).add(p); put(buckle, v.x, v.y, v.z, white); } buckle.idx.push(...g.index.array); }
  return Object.fromEntries(Object.entries({ foot, shoe, buckle }).map(([name, M]) => {
    const c = M.pos.length / 3, pos = [], col = [], ji = [], jw = [], idx = []; [['Left', 1], ['Right', -1]].forEach(([S, s], side) => { const b = id(S); for (let i = 0; i < c; i++) { const [x, y, z] = M.pos.slice(i * 3, i * 3 + 3), toe = y < .06 ? smooth(z, .098, .132) : 0, fo = Math.max(y < .03 ? 1 : bend(y), smooth(z, .03, .06)); pos.push(s * x / k, y / k, z / k); ji.push(...b, 0); jw.push(1 - fo, fo * (1 - toe), fo * toe, 0); } col.push(...M.col); for (let i = 0; i < M.idx.length; i += 3) { const [p, q, r] = M.idx.slice(i, i + 3).map(e => e + side * c); idx.push(p, ...(s > 0 ? [q, r] : [r, q])); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); g.setIndex(idx); g.computeVertexNormals(); return [name, g];
  }));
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
const BRAID = { x: .074, y: .03, z: -.045 }; // where they start, from the top of the neck

/** Adds what the look asks for. model: posed at rest; at: where its joints are; head: the group hats hang from, `inHead` metres to a unit of it round `skull`. */
export function wear({ look, model, build, at, key, bones, rest, head, skull, inHead, mats, own }) {
  const part = {}; model.traverse(o => { if (o.isMesh) part[o.name] = o; }); const { unit, size } = build, k = unit / size, { a, b } = look, { tee, jeans, shoes, knit } = part, J = Object.fromEntries(Object.entries(at).map(([n, v]) => [n, v.clone().divideScalar(size)]));
  const keep = (id, f) => look.lite ? once('mat' + id, f) : (x => (own.push(x), x))(f()), std = o => new THREE.MeshStandardMaterial({ roughness: .92, side: THREE.DoubleSide, ...o });
  const add = (name, geo, mat, like) => { const o = new THREE.SkinnedMesh(geo, mat); o.name = name; o.position.copy(like.position); o.quaternion.copy(like.quaternion); o.scale.copy(like.scale); like.parent.add(o); o.bind(like.skeleton, like.bindMatrix); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };
  const cutOut = (o, code) => { o.material = tailor(o.material.clone(), k, code); own.push(o.material); const d = tailor(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), k, code); own.push(d); o.customDepthMaterial = d; };
  const top = look.top, barefoot = look.socks === 'bare', socks = look.socks === 'none' || barefoot ? '' : look.socks, // '' with plain ones or none
    sandals = look.shoes === 'sandals', rolled = top !== 'dress' && (socks || sandals);

  const band = tee && TOPS_WITH_BAND.has(top) && once(`neck${key}`, () => neckband(tee, k)), trim = top === 'dress' ? a : b; if (band) add('neckband', band, keep('neckband' + trim, () => std({ color: trim, map: ribs() })), tee);
  if (top === 'dress') {
    const print = keep(`print${a}${b}`, () => std({ map: flowers(a, b, look.lite ? 256 : 512) }));
    tee.material = print; cutOut(tee, `if (p.y < ${(WAIST - .012).toFixed(3)}) discard;`);
    add('skirt', once(`skirt${key}${!look.stands}`, () => skirt(jeans, tee, k, !look.stands, J, once(`legs${key}`, () => leggings(jeans, k, J)))), print, jeans);
    const belt = once(`belt${key}`, () => { const T = hull(tee, k), g = new THREE.BufferGeometry(), pos = [], idx = [], ji = [], jw = [], n = 64, on = sewn(tee, k); for (let j = 0; j <= 4; j++) for (let i = 0; i <= n; i++) { const az = i / n * 2 * PI, q = on(az, WAIST), r = (q?.r || T(az, WAIST)) + .002 + Math.sin(j / 4 * PI) * .004; pos.push(Math.sin(az) * r / k, (WAIST + .014 - j * .007) / k, (Math.cos(az) * r + AX) / k); ji.push(...(q?.bones || [0, 0, 0, 0])); jw.push(...(q?.weights || [1, 0, 0, 0])); if (i && j) { const o = j * (n + 1) + i, u = o - n - 1; idx.push(u - 1, o - 1, u, u, o - 1, o); } } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4)); g.setIndex(idx); g.computeVertexNormals(); return g; });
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
  let to, tone, legs; if (bare) { // legs under a dress, or socks below rolled-up jeans
    const dress = top === 'dress'; to = socks ? .31 : barefoot ? 0 : dress ? .185 : .36; tone = dress || barefoot ? once(`tone${key}`, () => skinTone(part.arms || part.skin)) : null; const white = rgb('#ece6d8');
    const code = `${dress ? '' : 'if (p.y > .34) discard; '}if (p.y < ${to.toFixed(3)}) { float an = atan(p.z - .01, ax - ${J.LeftLeg.x.toFixed(3)}) / 6.2832 + .5, h = p.y - .06; vec3 A = ${rgb(a)}, B = ${rgb(b)}, c = ${white}; ${
      socks === 'stripes' ? 'c = fract(h / .044) < .5 ? A : B;' : socks ? 'vec2 q = vec2(abs(fract(an * 6.) - .5) * 14., abs(mod(h, .085) - .0425) / .0042); q = floor(q); if (q.y < 7. && ((abs(q.x - q.y) < 1.5 && q.x + q.y > 1.) || q.x + q.y < 1.)) c = A; if (q.y == 9.) c = B;' : ''}
      ${socks ? `if (p.y > ${(to - .022).toFixed(3)}) c = A;` : ''} c *= .82 + .18 * abs(sin(an * 230.)); diffuseColor.rgb = c; }${dress ? ` else if (p.y > .5) diffuseColor.rgb = ${rgb(b)};` : ''}`; // under a dress, short leggings
    legs = add('legs', once(`shins${key}${to}${sandals}`, () => shins(jeans, shoes, k, J, to, build.hand ? 1 : 1.12, sandals ? .035 : .075)), keep(`legs${code}${k}${key}`, () => tailor(std({ color: tone || '#ece6d8', roughness: tone ? .62 : .92 }), k, code)), jeans);
    if (top === 'dress') jeans.visible = false; else { legs.name = 'socks'; cutOut(jeans, `if (p.y < .215) discard; if (p.y < .262) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .62), .55) * (p.y > .258 ? .45 : 1.); }`); }
  }
  if (sandals) {
    const g = once(`sandal${key}${barefoot}${to}`, () => sandal(shoes, legs.geometry, k, J, !barefoot)), knitted = `vec3 A = ${rgb(a)}, B = ${rgb(b)}, c = ${socks === 'stripes' ? 'fract((p.z - .012) / .044) < .5 ? A : B' : socks ? `p.z > .15 ? A : ${rgb('#ece6d8')}` : rgb('#ece6d8')}; diffuseColor.rgb = c * (.84 + .16 * abs(sin(p.x * 1100.)));`;
    add('feet', g.foot, keep(`feet${look.socks}${a}${b}${k}${key}`, () => !barefoot ? tailor(std({ color: '#ffffff' }), k, knitted) : std({ color: tone, roughness: .62, vertexColors: true })), shoes); add('buckles', g.buckle, keep('brass', () => new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .9, roughness: .3 })), shoes);
    shoes.geometry = g.shoe; shoes.material = keep('sandals', () => std({ vertexColors: true, roughness: .58 }));
  }

  // ribbons, hung on the head in the hats' space
  const hair = part.hair, hatted = (look.hat || 'helmet') !== 'none', silk = c => keep('silk' + c, () => std({ color: c, roughness: .45 })), pin = (geo, mat, p, parent = head) => { const o = new THREE.Mesh(geo, mat); o.position.copy(p); o.castShadow = o.receiveShadow = true; o.name = 'ribbon'; parent.add(o); return o; };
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
  if (look.beads) { // wooden beads, lying on whatever is worn
    const g = once(`beads${key}${top}${a}${b}`, () => { // rays from inside the chest find where a string round the neck would lie
      const T = [], O = V(0, 1.2, J.Neck.z + .012), ray = new THREE.Ray(O.clone(), V()), hit = V(), out = []; for (const o of (top === 'knit' || top === 'flannel' ? [knit, part.collar, part.skin] : [tee, part.skin, band && { geometry: band, visible: true }])) if (o && (o.visible || o === tee)) { const p = o.geometry.attributes.position, ix = o.geometry.index.array; for (let i = 0; i < ix.length; i += 3) { const v = [0, 1, 2].map(c => V().fromBufferAttribute(p, ix[i + c]).multiplyScalar(k)); if (v.every(q => q.y > 1.14 && q.y < 1.37 && Math.abs(q.x) < .17)) T.push(v); } }
      let line = []; for (let i = 0; i < 90; i++) { const az = i / 90 * 2 * PI, c = Math.cos(az), up = c > 0 ? lerp(1.22, .64, smooth(c, 0, 1)) : lerp(1.22, 1.08, smooth(-c, 0, 1)); ray.direction.set(Math.sin(az) * Math.cos(up), Math.sin(up), c * Math.cos(up)); let r = 0; for (const v of T) if (ray.intersectTriangle(...v, false, hit)) r = Math.max(r, hit.distanceTo(O)); line.push([r || .1, ray.direction.clone()]); }
      line = line.map(([r, d], i) => { let q = 0; for (let e = -2; e < 3; e++) q += line[(i + e + 90) % 90][0]; return d.multiplyScalar(Math.max(r, q / 5) + .0025).add(O); }); const curve = new THREE.CatmullRomCurve3(line, true), n = Math.round(curve.getLength() / .0082);
      for (let i = 0; i < n; i++) { const p = curve.getPointAt(i / n); if (top === 'cardigan' && p.y < 1.29 && (p.z < 0 || Math.abs(p.x) > .015 + .05 * smooth(p.y, 1.08, 1.27))) continue; const s = new THREE.SphereGeometry(i % 4 ? .0036 : .005, 10, 8), C = new THREE.Color(i % 4 ? a : b); s.translate(p.x, p.y, p.z); const col = new Float32Array(s.attributes.position.count * 3); for (let j = 0; j < col.length; j += 3) col.set([C.r, C.g, C.b], j); s.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.push(s); } return mergeGeometries(out); });
    const hang = new THREE.Group(); hang.quaternion.copy(rest.Spine2).invert(); hang.position.copy(at.Spine2).negate().applyQuaternion(hang.quaternion); bones.Spine2.add(hang); const o = pin(g, keep('beads', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 })), V(), hang); o.name = 'beads'; o.scale.setScalar(size);
  }
}

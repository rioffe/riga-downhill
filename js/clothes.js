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

/** Jeans drawn in to the legs. */
const leggings = (jeans, k, at) => reshaped(jeans.geometry, k, v => {
  const s = v.x < 0 ? 'Right' : 'Left', up = at[s + 'UpLeg'], kn = at[s + 'Leg'], ft = at[s + 'Foot'], [a, b] = v.y > kn.y ? [up, kn] : [kn, ft], t = Math.min(1, Math.max(0, (a.y - v.y) / (a.y - b.y))), cx = lerp(a.x, b.x, t), cz = lerp(a.z, b.z, t);
  const f = v.y > kn.y ? lerp(.74, .97, smooth(v.y, kn.y + .05, up.y + .02)) : lerp(.5, .74, smooth(v.y, ft.y + .04, kn.y + .02)); v.x = cx + (v.x - cx) * f; v.z = cz + (v.z - cz) * f;
});

// A leg by height: half its width, and how far it reaches forward and back from the line through the joints.
const LEG = [[.62, .056, .058, .058], [.52, .051, .053, .053], [.455, .0455, .048, .045], [.42, .0445, .049, .041], [.385, .041, .044, .041], [.34, .042, .039, .049], [.29, .0405, .037, .05], [.24, .035, .034, .043], [.19, .029, .03, .034], [.15, .026, .028, .029], [.12, .0255, .028, .028], [.075, .025, .028, .027]];
/** Both legs, modelled round the joints, from inside the clothes down into the shoes. sock: how high it comes; it stands a little off the skin. */
function shins(jeans, shoes, k, at, sock, thick) {
  const names = jeans.skeleton.bones.map(b => b.name), pos = [], ji = [], jw = [], idx = [], n = 28, ys = []; for (let y = .62; y > .075; y -= .0125) ys.push(y); ys.push(sock + .0015, sock - .0015); ys.sort((a, b) => b - a);
  const { position: P, skinIndex: I, skinWeight: W } = shoes.geometry.attributes, foot = shoes.skeleton.bones.map(b => /Foot|Toe/.test(b.name)), bins = {}; for (let i = 0; i < P.count; i++) { const e = bins[Math.round(P.getY(i) * k / .02)] ||= [0, 0]; for (let c = 0; c < 4; c++) if (foot[comp(I, i, c)]) e[0] += comp(W, i, c); e[1]++; } // the ankle bends as the shoe does
  const bend = y => { const u = y / .02, a = Math.floor(u), g = q => bins[q] ? bins[q][0] / bins[q][1] : q > 4 ? 0 : 1; return lerp(g(a), g(a + 1), u - a); };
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
function skinTone(mesh) {
  const c = new THREE.Color('#dfa780'), im = mesh?.material.map?.image, uv = mesh?.geometry.attributes.uv; if (!im || !uv) return mesh?.material.color && !mesh.material.map ? mesh.material.color.clone() : c;
  const S = 256, k = document.createElement('canvas'); k.width = k.height = S; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data, sum = [0, 0, 0], flip = mesh.material.map.flipY; let n = 0;
  for (let i = 0; i < uv.count; i += 3) { const x = Math.floor((uv.getX(i) % 1 + 1) % 1 * S), v = (uv.getY(i) % 1 + 1) % 1, y = Math.min(S - 1, Math.floor((flip ? 1 - v : v) * S)), o = (y * S + x) * 4; for (let q = 0; q < 3; q++) sum[q] += d[o + q]; n++; }
  return c.setRGB(...sum.map(x => x / n / 255), THREE.SRGBColorSpace).multiply(mesh.material.color);
}

/** Gym shoes without their laces and eyelets, which are the small pieces of the mesh. */
function unlaced(geo) {
  const g = geo.clone(), p = g.attributes.position, idx = g.index.array, seen = new Map(), up = Int32Array.from({ length: p.count }, (_, i) => { const q = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; if (!seen.has(q)) seen.set(q, i); return seen.get(q); }), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < idx.length; i += 3) { up[f(idx[i])] = f(idx[i + 1]); up[f(idx[i + 1])] = f(idx[i + 2]); }
  const box = new Map(), v = V(); for (let i = 0; i < p.count; i++) { const k = f(i); if (!box.has(k)) box.set(k, new THREE.Box3()); box.get(k).expandByPoint(v.fromBufferAttribute(p, i)); }
  const large = Math.max(...[...box.values()].map(b => b.max.z - b.min.z)), keep = []; for (let i = 0; i < idx.length; i += 3) { const b = box.get(f(idx[i])); if (b.max.z - b.min.z > large * .8) keep.push(idx[i], idx[i + 1], idx[i + 2]); } g.setIndex(keep); return g;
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
  const top = look.top, socks = look.socks === 'none' ? '' : look.socks, sandals = look.shoes === 'sandals', rolled = top !== 'dress' && (socks || sandals);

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
      bool front = p.z > .015; float half_ = mix(.078, .098, smoothstep(1.15, 1.0, p.y)), sx = front ? .062 : mix(.016, .062, smoothstep(1.08, 1.27, p.y)), strap = abs(ax - sx), topY = front ? 1.155 : 1.045;
      bool body = p.y < topY && (ax < half_ || p.y < mix(1.0, .965, smoothstep(.1, .16, ax))), on = strap < .0135 && p.y >= topY - .03; if (p.y < .815 || !(body || on)) discard;
      if (body && !on && (abs(p.y - topY + .007) < .0011 || (p.y > 1.0 && abs(ax - half_ + .007) < .0011) || abs(p.y - .955) < .0011 || abs(p.y - .985) < .0011)) { ${seam} }
      if (front) { vec2 q = vec2(ax, p.y - 1.075); if (ax < .045 && abs(q.y) < .04 && (ax > .0432 || abs(q.y) > .0382 || abs(q.y - .026) < .0009)) { ${seam} }
        float r = distance(vec2(ax, p.y), vec2(sx, 1.138)); if (r < .0085) diffuseColor.rgb = r > .0065 ? vec3(.3, .18, .04) : vec3(.95, .68, .25); }`);
    cutOut(tee, 'if (p.y < .985 || (p.z > .015 && p.y < 1.145 && ax < mix(.078, .098, smoothstep(1.15, 1.0, p.y)) - .012)) discard;');
  }
  if (top === 'cardigan') {
    tee.material = keep('under', () => std({ color: '#e9e4d6' }));
    cutOut(tee, 'if (p.z < .0 || ax > .085 || p.y < .85) discard;');
    cutOut(knit, `
      float gap = p.z > 0. && p.y > .0 ? .012 + .05 * smoothstep(1.08, 1.27, p.y) : -1.; if (ax < gap) discard;
      if (p.z > 0. && ax < gap + .019) { diffuseColor.rgb = ${rgb(a)} * (.42 + .3 * abs(sin(p.y * 520.))); float r = distance(vec2(p.x, mod(p.y, .062)), vec2(gap + .0095, .031)); if (p.x > 0. && p.y < 1.12 && r < .0066) diffuseColor.rgb = r < .0022 && r > .001 ? vec3(.05) : ${rgb(b)}; }`);
  }
  const bare = top === 'dress' || rolled;
  if (bare) { // legs under a dress, or socks below rolled-up jeans
    const dress = top === 'dress', to = socks ? .31 : dress ? .185 : .36, tone = dress ? once(`tone${key}`, () => skinTone(part.arms)) : null, white = rgb('#ece6d8');
    const code = `${dress ? '' : 'if (p.y > .34) discard; '}if (p.y < ${to}) { float an = atan(p.z - .01, ax - ${J.LeftLeg.x.toFixed(3)}) / 6.2832 + .5, h = p.y - .06; vec3 A = ${rgb(a)}, B = ${rgb(b)}, c = ${white}; ${
      socks === 'stripes' ? 'c = fract(h / .044) < .5 ? A : B;' : socks ? 'vec2 q = vec2(abs(fract(an * 6.) - .5) * 14., abs(mod(h, .085) - .0425) / .0042); q = floor(q); if (q.y < 7. && ((abs(q.x - q.y) < 1.5 && q.x + q.y > 1.) || q.x + q.y < 1.)) c = A; if (q.y == 9.) c = B;' : ''}
      ${socks ? `if (p.y > ${(to - .022).toFixed(3)}) c = A;` : ''} c *= .82 + .18 * abs(sin(an * 230.)); diffuseColor.rgb = c; }${dress ? ` else if (p.y > .5) diffuseColor.rgb = ${rgb(b)};` : ''}`; // under a dress, short leggings
    const legs = add('legs', once(`shins${key}${to}`, () => shins(jeans, shoes, k, J, to, build.hand ? 1 : 1.12)), keep(`legs${code}${k}${key}`, () => tailor(std({ color: tone || '#ece6d8', roughness: dress ? .62 : .92 }), k, code)), jeans);
    if (top === 'dress') jeans.visible = false; else { legs.name = 'socks'; cutOut(jeans, `if (p.y < .215) discard; if (p.y < .262) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .62), .55) * (p.y > .258 ? .45 : 1.); }`); }
  }
  if (sandals) {
    const sock = socks ? rgb(socks === 'stripes' ? b : '#ece6d8') : rgb('#ece6d8'), F = J.LeftFoot; shoes.material = shoes.material.clone(); shoes.material.vertexColors = false; own.push(shoes.material); shoes.material.color.set('#ffffff');
    tailor(shoes.material, k, `if (p.y > .108) discard; float z = p.z - ${F.z.toFixed(3)}, side = ax - ${F.x.toFixed(3)} - z * .12; vec3 c = ${sock} * (.86 + .14 * abs(sin(p.y * 900.))), l = vec3(.3, .12, .04);
      bool strap = abs(z - .085) < .011 || abs(z - .125) < .011 || (abs(side) < .009 && z > .02 && z < .13) || abs(p.y - .088 + z * .12) < .009 || (z < -.012 && p.y < .085);
      if (strap) c = l; if (p.y < .022) c = p.y < .011 ? vec3(.12, .07, .04) : vec3(.55, .36, .17); diffuseColor.rgb = c;`);
    shoes.geometry = once(`sandal${key}`, () => reshaped(unlaced(shoes.geometry), k, v => { const s = v.x < 0 ? -1 : 1, cx = s * (F.x + (v.z - F.z) * .12), h = smooth(v.y, .02, .06), f = lerp(1, v.y > .1 ? .74 : .86, h); v.x = cx + (v.x - cx) * f; if (v.z > F.z + .02) v.y = v.y > .02 ? .02 + (v.y - .02) * .82 : v.y; }));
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
    const on = [part[top === 'knit' || top === 'flannel' ? 'knit' : 'tee'], part.skin].filter(Boolean), list = []; for (const o of on) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) * k; if (y > 1.13 && y < 1.36 && Math.abs(p.getX(i) * k) < .13) list.push([p.getX(i) * k, y, p.getZ(i) * k]); } }
    const g = once(`beads${key}${top}${a}${b}`, () => { const n = 46, out = [], cz = J.Neck.z + .012; for (let i = 0; i < n; i++) { const az = i / n * 2 * PI, c = Math.cos(az), y = 1.305 - .1 * smooth(c, -.25, 1), dx = Math.sin(az), dz = c; let r = .06; for (const [x, Y, z] of list) { if (Math.abs(Y - y) > .012) continue; const q = x * dx + (z - cz) * dz, e = Math.abs(x * dz - (z - cz) * dx); if (q > 0 && e < .014) r = Math.max(r, Math.min(q, .118)); } if (top === 'cardigan' && (c < 0 || Math.abs(dx * r) > .02 + .05 * smooth(y, 1.08, 1.27))) continue; const s = new THREE.SphereGeometry(i % 4 ? .0058 : .0078, 10, 8), C = new THREE.Color(i % 4 ? a : b); s.translate(dx * (r + .004), y, cz + dz * (r + .004)); const col = new Float32Array(s.attributes.position.count * 3); for (let j = 0; j < col.length; j += 3) col.set([C.r, C.g, C.b], j); s.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.push(s); } return mergeGeometries(out); });
    const hang = new THREE.Group(); hang.quaternion.copy(rest.Spine2).invert(); hang.position.copy(at.Spine2).negate().applyQuaternion(hang.quaternion); bones.Spine2.add(hang); const o = pin(g, keep('beads', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 })), V(), hang); o.name = 'beads'; o.scale.setScalar(size);
  }
}

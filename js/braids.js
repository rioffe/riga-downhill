// Two braids over winter clothes. Each is a chain, like the scarf: it starts behind the ear, goes where the head goes,
// and from there hangs over the scarf or the collar, lies on the coat and the upper arms, and takes the wind.
// Reckoned in the rest pose of the chest, in metres on a kid of size 1.
import * as THREE from 'three';
import { lerp } from './sim.js';
import { U } from './render.js';
import { along } from './scarf.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), STEP = .02, R = .02, LONGER = 1.6, FULLER = 1.2; // between two points of the chain, and half as thick as a braid; and how much longer and thicker they are than modelled: the way over a scarf takes some

/** Takes the braids off the hair. at: where they start, for the one on the left; lean: the way they were modelled to hang. */
function unpick(geo, k, at, lean, chest) {
  const free = geo.attributes.free, P = geo.attributes.position, N = geo.attributes.normal, ix = geo.index.array, keep = [], tail = [[], []], v = V(), n = V();
  for (let i = 0; i < ix.length; i += 3) (free.getX(ix[i]) ? tail[P.getX(ix[i]) > 0 ? 0 : 1] : keep).push(ix[i], ix[i + 1], ix[i + 2]);
  const hair = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(geo.attributes)) hair.setAttribute(name, a); hair.setIndex(keep);
  let long = 0; const sides = tail.map((list, q) => {
    const s = q ? -1 : 1, from = V(at.x * s, at.y, at.z), run = V(lean.x * s, lean.y, lean.z).normalize(), across = V(s, 0, 0).cross(run).normalize(), off = run.clone().cross(across), map = new Map(), idx = list.map(i => { if (!map.has(i)) map.set(i, map.size); return map.get(i); }), ids = [...map.keys()], m = ids.length, g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geo.attributes)) if (!/skin|free/.test(name)) { const b = new a.array.constructor(m * a.itemSize); ids.forEach((i, j) => { for (let c = 0; c < a.itemSize; c++) b[j * a.itemSize + c] = a.array[i * a.itemSize + c]; }); g.setAttribute(name, new THREE.BufferAttribute(b, a.itemSize, a.normalized)); }
    const T = new Float32Array(m), S = new Float32Array(m * 4), A = new Float32Array(m), ji = new Uint16Array(m * 4), jw = new Float32Array(m * 4);
    ids.forEach((i, j) => { v.fromBufferAttribute(P, i).multiplyScalar(k).sub(from); n.fromBufferAttribute(N, i); const t = v.dot(run) * LONGER; long = Math.max(long, t); T[j] = t / STEP; S.set([v.dot(across) * FULLER, v.dot(off) * FULLER, n.dot(across), n.dot(off)], j * 4); A[j] = n.dot(run); ji[j * 4] = chest; jw[j * 4] = 1; });
    for (const [name, a, c] of [['aT', T, 1], ['aS', S, 4], ['aA', A, 1], ['skinIndex', ji, 4], ['skinWeight', jw, 4]]) g.setAttribute(name, new THREE.BufferAttribute(a, c)); g.setIndex(idx); return g;
  }); return { hair, sides, count: Math.ceil(long / STEP) + 1 };
}

/** hair: the mesh; ring: what lies round the neck, [{ c, q, thick, high }]: a place, the way out from the neck, and half its thickness and height; coat(az, y): how far out the coat is; arm: how thick a sleeve is.
 *  Returns what moves them, as hangScarf does. */
export function hangBraids({ hair, k, J, size, AX, start, once, key, coat, ring, arm, add, mesh, wind, own }) {
  const names = hair.skeleton.bones.map(b => b.name), at = V(start.x + .006, start.y, start.z).divideScalar(size); at.y += J.Head.y; const lean = V(.2, -.62, -.2), { hair: bare, sides, count: n } = once(`braids${key}`, () => unpick(hair.geometry, k, at, lean, names.indexOf('Spine2')));
  hair.geometry = bare; const list = mesh.skeleton.bones, bone = q => { const i = list.findIndex(b => b.name === q); return [list[i], mesh.skeleton.boneInverses[i]]; }, B = ['Spine2', 'Head', 'LeftArm', 'RightArm'].map(bone), M = B.map(() => new THREE.Matrix4()), I = new THREE.Matrix4();
  const down = V(), back = V(), side = V(), v = V(), w = V(), d = V(), q = new THREE.Quaternion(), carry = (p, m) => p.divideScalar(k).applyMatrix4(M[m]).multiplyScalar(k); let last = null;
  const chains = sides.map((g, c) => {
    const s = c ? -1 : 1, data = new Float32Array(n * 8), tex = new THREE.DataTexture(data, n, 2, THREE.RGBAFormat, THREE.FloatType), mat = hair.material.clone(); mat.onBeforeCompile = hair.material.onBeforeCompile; along(mat, tex, k, 'braid'); own.push(tex, mat); const o = add('braid', g, mat, hair); o.castShadow = false;
    const run = V(lean.x * s, lean.y, lean.z).normalize(), from = V(at.x * s, at.y, at.z), way = new THREE.CatmullRomCurve3([from, from.clone().addScaledVector(run, STEP), V(s * .15, J.Neck.y + .07, .0), V(s * .15, J.Neck.y + .0, .075), V(s * .125, J.Neck.y - .09, .15), V(s * .115, J.Neck.y - .4, .19)]), L = way.getLength();
    return { s, data, tex, from, run, out: V(s, 0, 0).addScaledVector(run, -run.x * s).normalize(), p: Array.from({ length: n }, (_, i) => way.getPointAt(Math.min(1, i * STEP / L))), was: Array.from({ length: n }, () => V()), nn: Array.from({ length: n }, () => V()), way, L };
  });
  const arms = [['Left', 2], ['Right', 3]].map(([name, m]) => ({ m, a: V(), b: V(), from: J[name + 'Arm'], to: J[name + 'ForeArm'] }));
  /** Moves p out of whatever it is in. True if it was in something. */
  function leave(p) {
    let hit = false;
    for (const o of ring) { d.subVectors(p, o.c); if (d.lengthSq() > .006) continue; const x = d.dot(o.q), r = Math.sqrt(Math.max(0, d.lengthSq() - x * x)), e = Math.hypot(x / (o.thick + R), r / (o.high + R)); if (e < 1) { if (x < 0) d.addScaledVector(o.q, -2 * x); p.copy(o.c).addScaledVector(d, 1 / Math.max(e, .2)); hit = true; } }
    if (p.y < J.Neck.y + .02) { const z = p.z - AX, l = Math.hypot(p.x, z) || .001, az = Math.atan2(p.x, z), f = l - coat(az, p.y) - R; if (f < 0) { const g = Math.max(-3, Math.min(3, (coat(az, p.y + .012) - coat(az, p.y - .012)) / .024)), u = -f / (1 + g * g); p.x += p.x / l * u; p.z += z / l * u; p.y -= g * u; hit = true; } }
    for (const o of arms) { w.subVectors(o.b, o.a); d.subVectors(p, o.a); const t = Math.max(0, Math.min(1, d.dot(w) / w.lengthSq())); d.addScaledVector(w, -t); const l = d.length(), r = arm + R; if (l < r) { p.addScaledVector(d, (r - l) / (l || 1)); hit = true; } }
    return hit;
  }
  function step(c, dt, time) {
    const { p, was, s } = c, u = wind.value, f = 48 * u * u, keep = Math.exp(-dt * 3);
    for (let i = 2; i < n; i++) { const fore = p[i].z < J.Neck.z + .13 ? 6 * Math.max(0, 1 - u * 3) : 0, far = i / n, gust = Math.sin(time * (5 + 13 * u) - far * 5 + s), sway = Math.sin(time * (3 + 8 * u) - far * 4 + s * 2); v.subVectors(p[i], was[i]).multiplyScalar(keep); was[i].copy(p[i]); p[i].add(v).addScaledVector(down, (9.8 + .3 * f * gust) * dt * dt).addScaledVector(back, f * dt * dt).addScaledVector(side, (.2 + .2 * f) * sway * dt * dt); p[i].z += fore * dt * dt; } // (worn in front of the shoulders, till the wind takes them)
    for (let r = 0; r < 8; r++) for (let i = 2; i < n; i++) {
      v.subVectors(p[i], p[i - 1]); let l = v.length() || 1; if (i > 2) { const e = (l - STEP) / l * .5; p[i].addScaledVector(v, -e); p[i - 1].addScaledVector(v, e); } else p[i].addScaledVector(v, STEP / l - 1);
      v.subVectors(p[i], p[i - 2]); l = v.length() || 1; const min = STEP * 1.84; if (l < min) p[i].addScaledVector(v, (min - l) / l * .6);
      if (leave(p[i])) was[i].lerp(p[i], .3);
    }
    for (let i = 2; i < n; i++) { v.subVectors(p[i], p[i - 1]); const l = v.length() || 1; if (l > STEP) { p[i].addScaledVector(v, STEP / l - 1); was[i].addScaledVector(v, (STEP / l - 1) * .8); } }
  }
  return group => {
    for (const [b] of B) b.updateWorldMatrix(true, false); B.forEach(([b, inv], i) => M[i].multiplyMatrices(b.matrixWorld, inv).multiply(mesh.bindMatrix)); I.copy(M[0]).invert(); for (const m of M) m.premultiply(I);
    down.set(0, -1, 0).transformDirection(I); back.set(0, 0, -1).transformDirection(group.matrixWorld).transformDirection(I); side.set(1, 0, 0).transformDirection(group.matrixWorld).transformDirection(I); for (const o of arms) { carry(o.a.copy(o.from), o.m); carry(o.b.copy(o.to), o.m); }
    const now = U.uTime.value, dt = last === null ? 9 : now - last, fresh = dt < 0 || dt > .3; last = now;
    for (const c of chains) {
      const { p, was, nn, data } = c, root = () => { carry(p[0].copy(c.from), 1); carry(p[1].copy(c.from).addScaledVector(c.run, STEP), 1); was[0].copy(p[0]); was[1].copy(p[1]); };
      if (fresh) { for (let i = 0; i < n; i++) { c.way.getPointAt(Math.min(1, i * STEP / c.L), p[i]); was[i].copy(p[i]); } root(); for (let i = 0; i < 150; i++) step(c, 1 / 90, now - (150 - i) / 90); }
      else { root(); if (dt > 0) { const m = Math.max(1, Math.ceil(dt * 90)); for (let i = 1; i <= m; i++) step(c, dt / m, now - dt + dt * i / m); } }
      nn[0].copy(c.out).transformDirection(M[1]); nn[1].copy(nn[0]); for (let i = 2; i < n; i++) { v.subVectors(p[i - 1], p[i - 2]).normalize(); w.subVectors(p[i], p[i - 1]).normalize(); nn[i].copy(nn[i - 1]).applyQuaternion(q.setFromUnitVectors(v, w)).addScaledVector(w, -nn[i].dot(w)).normalize(); }
      for (let i = 0; i < n; i++) { p[i].toArray(data, i * 4); nn[i].toArray(data, (n + i) * 4); } c.tex.needsUpdate = true;
    }
  };
}

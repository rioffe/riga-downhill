// The scarf: one knitted band. Its middle line is a chain of points: from one end up the chest, once and a half round the neck, and down the back.
// The turns are held by the neck; both ends are free. They weigh something, don't stretch, don't fold sharply, lie on the coat and take the wind.
// All of it is reckoned in the rest pose of the chest, in metres on a kid of size 1, so that speed and jolts of the sled can't tear it.
import * as THREE from 'three';
import { lerp } from './sim.js';
import { U } from './render.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const SCARF = { front: .29, back: .33, fringe: .045, wide: .104, thick: .02, cols: 32, row: .0046 };

/** How it lies when nobody moves. chest(az, y): how far out the coat is; lift(az): how much higher the turns sit there. */
export function scarfPath({ J, AX, chest, lift, over, mesh, k }) {
  const { front, back, fringe, thick } = SCARF, c = [], n = [], add = (p, q) => { c.push(p); n.push(q.normalize()); };
  const surface = (x, y, side) => { let z = .1; for (let i = 0; i < 4; i++) { const az = Math.atan2(x, side * z), r = Math.max(chest(az, y - .016), chest(az, y), chest(az, y + .016)); z = Math.sqrt(Math.max(.0016, r * r - x * x)); } return AX + side * (z + thick / 2 + .003); };
  const neck = (t, out, up) => { const f = Math.cos(t), R = over + out; return V(Math.sin(t) * R, J.Neck.y + .012 + lift(t) + up - .052 * Math.max(0, f) + .002 * Math.max(0, -f), J.Neck.z + .014 + f * (R * 1.05 + .004)); };
  const down = (side, s, len) => { const x = side > 0 ? .038 + .01 * s / len : -.034 - .006 * s / len, y = J.Neck.y + lift(side > 0 ? .35 : PI) - (side > 0 ? .092 : .056) - s, z = surface(x, y, side), hold = neck(side > 0 ? .35 : PI, side > 0 ? 0 : .02, 0).z; return V(x, y, side * Math.max(side * z, side * lerp(hold, z, smooth(s, 0, .06)))); };
  const F = Math.round((front + fringe) / .03), B = Math.round((back + fringe) / .03);
  for (let i = F; i >= 0; i--) add(down(1, i * .03, front), V(0, 0, 1));
  const a0 = .72, a1 = 3 * PI - .42, m = 30; for (let i = 0; i <= m; i++) { const t = lerp(a0, a1, i / m), late = smooth(t, 1.25 * PI, 2 * PI - .5); add(neck(t, -.002 + .024 * late, .004 * Math.sin(t * 1.7) + .008 * late), V(Math.sin(t), .12, Math.cos(t))); }
  for (let i = 0; i <= B; i++) add(down(-1, i * .03, back), V(0, 0, -1));
  const curve = new THREE.CatmullRomCurve3(c, false, 'centripetal'); curve.arcLengthDivisions = 600; const L = curve.getLength(), N = Math.round(L / .026), P = [], Q = [], at = [];
  for (let i = 0; i <= N; i++) { const t = curve.getUtoTmapping(i / N) * (c.length - 1), j = Math.min(c.length - 2, t | 0); at.push(t); P.push(curve.getPoint(t / (c.length - 1))); Q.push(n[j].clone().lerp(n[j + 1], t - j).normalize()); }
  const a = at.findIndex(t => t > F - .4), b = at.findIndex(t => t > F + m + 2.2); // a to b - 1 are held
  // what each free point lies on: the bones that move the coat under it
  const g = mesh.geometry.attributes, names = mesh.skeleton.bones.map(o => o.name), spine = ['Hips', 'Spine', 'Spine1', 'Spine2'].map(s => names.indexOf(s)), v = V(), raw = P.map(p => {
    const near = []; for (let i = 0; i < g.position.count; i++) { const d = v.fromBufferAttribute(g.position, i).multiplyScalar(k).distanceToSquared(p); if (near.length < 6 || d < near[5][0]) { near.push([d, i]); near.sort((x, y) => x[0] - y[0]); near.length = Math.min(6, near.length); } }
    const w = [0, 0, 0, 0]; for (const [, i] of near) for (let q = 0; q < 4; q++) { const s = spine.indexOf(g.skinIndex.getComponent(i, q)); w[s < 0 ? 3 : s] += g.skinWeight.getComponent(i, q); } const all = w.reduce((x, y) => x + y) || 1; return w.map(x => x / all); });
  const W = raw.map((_, i) => [0, 1, 2, 3].map(q => { let s = 0, z = 0; for (let d = -2; d <= 2; d++) { const r = raw[Math.min(N, Math.max(0, i + d))]; s += r[q]; z++; } const near = smooth(i >= b ? i - b : a - 1 - i, 0, 7); return lerp(q === 3 ? 1 : 0, s / z, near); })); // (next to the turns it goes with the chest, as they do)
  return { P, Q, W, a, b, N, L, h: L / N, spine };
}

/** The band itself. aT: how far along the chain, in points; aS: across, out of the cloth, and the normal in the same two directions. */
export function scarfGeometry(path, lite) {
  const { front, back, fringe, wide, thick } = SCARF, { L, h, P, Q } = path, aT = [], aS = [], uv = [], idx = [], n = lite ? 120 : 330, m = lite ? 12 : 32, l0 = fringe, l1 = L - fringe;
  const quad = w => { const o = aT.length - 1; idx.push(o - w - 2, o - 1, o - w - 1, o - w - 1, o - 1, o); }, put = (s, x, z, nx, nz, u, v) => { aT.push(s / h); aS.push(x, z, nx, nz); uv.push(u, v); };
  for (let i = -1; i <= n + 1; i++) {
    const s = lerp(l0, l1, Math.min(n, Math.max(0, i)) / n), open = Math.max(1 - smooth(s, l0 + front * .45, l0 + front + .05), smooth(s, l1 - back - .03, l1 - back * .5)), edge = Math.min(s - l0, l1 - s), end = i < 0 || i > n ? .02 : lerp(.55, 1, smooth(edge, 0, .008));
    const W = lerp(.076, wide, open) / 2 * (1 + .035 * Math.sin(s * 31)), H = lerp(.029, thick, open) / 2 * end, sec = e => { const c = Math.cos(e), q = Math.sin(e), x = Math.sign(c) * Math.abs(c) ** .62 * W; // gathered round the neck, flat at the ends
      return [x, Math.sign(q) * Math.abs(q) ** .7 * H + (1 - .8 * open) * .0042 * Math.cos(x / W * 5.4 + 2.2 * Math.sin(s * 9)) + .0012 * Math.sin(s * 70 + x * 60)]; };
    for (let j = 0; j <= m; j++) { const e = (j + .5) / m * 2 * PI, p = sec(e), p0 = sec(e - .09), p1 = sec(e + .09), dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz) || 1; put(s, p[0], p[1], dz / l, -dx / l, j / m * 2 % 2, (s - l0) / (l1 - l0)); if (i >= 0 && j) quad(m); }
  }
  // tassels: a few strands drawn through the edge and knotted
  const T = lite ? 7 : 11, q = lite ? 4 : 7, K = lite ? 3 : 8; for (const far of [0, 1]) for (let f = 0; f < T; f++) { const x0 = ((f + .5) / T - .5) * wide * .93, bend = Math.sin(f * 2.7 + far) * .004, len = fringe * (.9 + .1 * Math.sin(f * 4.1 + far * 2));
    for (let i = 0; i <= K; i++) { const u = i / K, r = (u < .22 ? .0042 + .0012 * Math.sin(u / .22 * PI) : .0034 + .0016 * u) * (i === K ? .35 : 1), s = far ? l1 - .004 + u * len : l0 + .004 - u * len; for (let j = 0; j <= q; j++) { const e = (far ? 1 : -1) * j / q * 2 * PI, c = Math.cos(e), z = Math.sin(e); put(s, x0 + bend * u * u + c * r, z * r, c, z, (f + .5 + c * .2) / T, far ? .998 - .004 * u : .002 + .004 * u); if (i && j) quad(q); } } }
  // which way round the faces go: ask one of them
  const spot = i => { const t = aT[i], j = Math.min(P.length - 2, t | 0), T_ = P[j + 1].clone().sub(P[j]), X = Q[j].clone().cross(T_).normalize(), Z = T_.clone().normalize().cross(X); return { p: P[j].clone().addScaledVector(T_, t - j).addScaledVector(X, aS[i * 4]).addScaledVector(Z, aS[i * 4 + 1]), n: X.multiplyScalar(aS[i * 4 + 2]).addScaledVector(Z, aS[i * 4 + 3]) }; };
  let sum = 0; for (let i = 300 * 3; i < 300 * 3 + 90; i += 3) { const [x, y, z] = [idx[i], idx[i + 1], idx[i + 2]].map(spot); sum += y.p.sub(x.p).cross(z.p.sub(x.p)).normalize().dot(x.n); } if (sum < 0) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  const g = new THREE.BufferGeometry(), count = aT.length, F = (name, a, c) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, c)); F('position', new Float32Array(count * 3), 3); F('normal', aS.flatMap((_, i) => i % 4 ? [] : [0, 1, 0]), 3); F('uv', uv, 2); F('aT', aT, 1); F('aS', aS, 4);
  const ji = new Uint16Array(count * 4), jw = new Float32Array(count * 4); for (let i = 0; i < count; i++) { ji[i * 4] = path.spine[3]; jw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4)); g.setIndex(idx); return g;
}

/** (aA: the part of the normal along the chain, for braids.) Bends a material along the chain, which it reads from a small texture: a row of places and a row of normals. */
export function along(mat, chain, k, name) {
  const before = mat.onBeforeCompile; mat.onBeforeCompile = s => {
    before?.call(mat, s); s.uniforms.uChain = { value: chain };
    s.vertexShader = `attribute float aT, aA; attribute vec4 aS; uniform highp sampler2D uChain; vec3 link(int i, int r){ return texelFetch(uChain, ivec2(clamp(i, 0, textureSize(uChain, 0).x - 1), r), 0).xyz; }\n` + s.vertexShader.replace('void main() {', `void main() {
      int i1 = min(int(aT), textureSize(uChain, 0).x - 2); float f = aT - float(i1); vec3 p0 = link(i1 - 1, 0), p1 = link(i1, 0), p2 = link(i1 + 1, 0), p3 = link(i1 + 2, 0); if (i1 == 0) p0 = 2. * p1 - p2; if (i1 + 2 > textureSize(uChain, 0).x - 1) p3 = 2. * p2 - p1;
      vec3 bent = .5 * (2. * p1 + (p2 - p0) * f + (2. * p0 - 5. * p1 + 4. * p2 - p3) * f * f + (3. * p1 - p0 - 3. * p2 + p3) * f * f * f), run = normalize((p2 - p0) + 2. * (2. * p0 - 5. * p1 + 4. * p2 - p3) * f + 3. * (3. * p1 - p0 - 3. * p2 + p3) * f * f);
      vec3 across = normalize(cross(mix(link(i1, 1), link(i1 + 1, 1), f), run)), off = cross(run, across);`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = across * aS.z + off * aS.w + run * aA;').replace('#include <begin_vertex>', `vec3 transformed = (bent + across * aS.x + off * aS.y) / ${k.toFixed(6)};`);
  }; mat.customProgramCacheKey = () => name + k.toFixed(6); return mat;
}

/** Hangs a scarf on a kid. Returns what moves it: call it after each new pose, with the kid's group. wind.value: 0 to 1. */
export function hangScarf({ path, geometry, material, add, mesh, k, wind, own }) {
  const { P, Q, W, a, b, N, h, spine } = path, n = N + 1, data = new Float32Array(n * 8), chain = new THREE.DataTexture(data, n, 2, THREE.RGBAFormat, THREE.FloatType);
  const mat = along(material, chain, k, 'scarf'), depth = along(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), chain, k, 'scarfdepth'); own.push(chain, mat, depth); add('scarf', geometry, mat, mesh).customDepthMaterial = depth;
  const p = P.map(v => v.clone()), was = P.map(v => v.clone()), nn = Q.map(v => v.clone()), lie = P.map(v => v.clone()), out = Q.map(v => v.clone()), bones = spine.map(i => mesh.skeleton.bones[i]), inv = spine.map(i => mesh.skeleton.boneInverses[i]);
  const M = [0, 1, 2, 3].map(() => new THREE.Matrix4()), I = new THREE.Matrix4(), S = new THREE.Matrix4(), down = V(), back = V(), side = V(), v = V(), w = V(), t = V(), q = new THREE.Quaternion(), free = i => i < a || i >= b; let last = null;
  const write = () => { for (let i = 0; i < n; i++) { p[i].toArray(data, i * 4); nn[i].toArray(data, (n + i) * 4); } chain.needsUpdate = true; };
  function step(dt, time) {
    const u = wind.value, f = 70 * u * u, keep = Math.exp(-dt * 2.6);
    for (let i = 0; i < n; i++) if (free(i)) {
      const tail = i >= b, far = tail ? (i - b) / (N - b) : (a - i) / a, gust = Math.sin(time * (5 + 15 * u) - far * 6 + (tail ? 0 : 2)), sway = Math.sin(time * (3.1 + 9 * u) - far * 4 + 1);
      v.subVectors(p[i], was[i]).multiplyScalar(keep); was[i].copy(p[i]); p[i].add(v).addScaledVector(down, 9.8 * dt * dt).addScaledVector(back, f * (tail ? 1 : .4) * dt * dt).addScaledVector(down, (tail ? .34 : .06) * f * gust * dt * dt).addScaledVector(side, (.3 + (tail ? .26 : .1) * f) * sway * dt * dt);
    }
    for (let r = 0; r < 7; r++) {
      for (const [from, to, d] of [[b, N, 1], [a - 1, 0, -1]]) for (let i = from; d > 0 ? i <= to : i >= to; i += d) {
        const o = i - d; v.subVectors(p[i], p[o]); const l = v.length() || 1, pull = (l - h) / l; if (free(o)) { p[i].addScaledVector(v, -pull * .5); p[o].addScaledVector(v, pull * .5); } else p[i].addScaledVector(v, -pull); // it doesn't stretch
        const e = i - 2 * d; v.subVectors(p[i], p[e]); const g = v.length() || 1, min = Math.min(h * 1.93, P[i].distanceTo(P[e])); if (g < min) { const s = (min - g) / g * .5; if (free(e)) { p[i].addScaledVector(v, s * .5); p[e].addScaledVector(v, -s * .5); } else p[i].addScaledVector(v, s); } // nor fold sharply: it's thick
        const deep = v.subVectors(p[i], lie[i]).dot(out[i]); if (deep < 0) { p[i].addScaledVector(out[i], -deep); was[i].lerp(p[i], .25); } // the coat is in the way, and wool drags on it
      }
    }
    for (const [from, to, d] of [[b, N, 1], [a - 1, 0, -1]]) for (let i = from; d > 0 ? i <= to : i >= to; i += d) { v.subVectors(p[i], p[i - d]); const l = v.length() || 1; if (l > h) { p[i].addScaledVector(v, h / l - 1); was[i].addScaledVector(v, (h / l - 1) * .8); } } // whatever stretch is left goes, from the neck outwards
  }
  function drape(group) {
    bones[3].updateWorldMatrix(true, false); for (let i = 0; i < 4; i++) M[i].multiplyMatrices(bones[i].matrixWorld, inv[i]).multiply(mesh.bindMatrix); I.copy(M[3]).invert();
    for (let i = 0; i < 3; i++) M[i].premultiply(I); M[3].identity();
    const turn = v => v.transformDirection(I); turn(down.set(0, -1, 0)); turn(back.set(0, 0, -1).transformDirection(group.matrixWorld)); turn(side.set(1, 0, 0).transformDirection(group.matrixWorld));
    for (let i = 0; i < n; i++) if (free(i)) { lie[i].set(0, 0, 0); for (let j = 0; j < 4; j++) if (W[i][j] > .002) { v.copy(P[i]).divideScalar(k).applyMatrix4(M[j]).multiplyScalar(k); lie[i].addScaledVector(v, W[i][j]); } }
    for (let i = 0; i < n; i++) if (free(i)) { const x = lie[Math.max(0, i - 1)], y = lie[Math.min(N, i + 1)]; t.subVectors(y, x).normalize(); out[i].copy(Q[i]).addScaledVector(t, -Q[i].dot(t)).normalize(); }
    const now = U.uTime.value, dt = last === null ? 9 : now - last; last = now;
    if (dt < 0 || dt > .3) { for (let i = 0; i < n; i++) if (free(i)) { p[i].copy(lie[i]); was[i].copy(p[i]); } for (let i = 0; i < 150; i++) step(1 / 90, now - (150 - i) / 90); } // a new scene: let it settle first
    else if (dt > 0) { const m = Math.max(1, Math.ceil(dt * 90)); for (let i = 1; i <= m; i++) step(dt / m, now - dt + dt * i / m); }
    // the flat of the cloth follows the bends, and turns to lie on the coat where it touches
    for (const [from, to, d] of [[b, N, 1], [a - 1, 0, -1]]) for (let i = from; d > 0 ? i <= to : i >= to; i += d) {
      v.subVectors(p[i - d], p[i - 2 * d]).normalize(); w.subVectors(p[i], p[i - d]).normalize(); nn[i].copy(nn[i - d]).applyQuaternion(q.setFromUnitVectors(v, w)); const touch = 1 - smooth(t.subVectors(p[i], lie[i]).dot(out[i]), .002, .03); nn[i].lerp(out[i], .5 * touch).addScaledVector(w, -nn[i].dot(w)).normalize();
      if (d > 0 && wind.value > .1) nn[i].addScaledVector(t.crossVectors(w, nn[i]), .05 * wind.value * Math.sin(now * 6 - i * .5)).normalize();
    }
    write();
  }
  write(); return drape;
}

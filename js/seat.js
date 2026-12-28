// Clothes on a bicycle saddle: trousers and shirts give way to it, and a dress is a piece of cloth that falls over it and over the legs.
import * as THREE from 'three';
import { U } from './render.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
const smooth = (x, a = 0, b = 1) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How broad the saddle is, half of it, at t from its back edge (0) to its nose (1): as in bike.js. */
const width = t => t < .16 ? .086 * Math.sqrt(Math.max(0, 1 - ((.16 - t) / .16) ** 2)) : t < .52 ? lerp(.086, .044, smooth((t - .16) / .36)) : t < .93 ? lerp(.044, .027, (t - .52) / .41) : .027 * Math.sqrt(Math.max(0, 1 - ((t - .93) / .07) ** 2));
const DEEP = .13; // whatever is this far under the top, or less, comes out upwards, the rest to the sides

/** Cloth lit alike from both sides: a scrap that folds over where a joint bends is not a black spot then. */
export const evenly = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
/** Keeps what a rider wears out of the saddle. seat: {top, back, nose, wide}, in metres in the kid's own space (z ahead), `wide` as a factor; own: gets what is to be disposed of. */
export function yieldTo(seat, model, group, own) {
  group.updateWorldMatrix(true, true); const inv = group.matrixWorld.clone().invert(), done = new Map(), over = ['knit', 'knitSleeves'].every(n => model.getObjectByName(n)?.visible);
  model.traverse(o => {
    if (!o.isSkinnedMesh || !o.visible || /^(hair|undercoat|eyes|lashes|skin|arms|shoes|skirt|scarf|braids)$/.test(o.name) || Array.isArray(o.material)) return;
    const to = inv.clone().multiply(o.matrixWorld), from = to.clone().invert(), m = o.material, id = m.id + ' ' + to.elements.map(e => e.toFixed(4)).join();
    if (!done.has(id)) {
      const c = m.clone(), was = m.onBeforeCompile, key = m.customProgramCacheKey(), gap = /bib|belt|tee|knit|collar/.test(o.name) ? .008 : .005; own.push(c);
      c.onBeforeCompile = (s, r) => {
        was.call(m, s, r); evenly(s); s.uniforms.uSeat = { value: new THREE.Vector4(seat.top, seat.back, seat.nose, seat.wide) }; s.uniforms.uTo = { value: to }; s.uniforms.uFrom = { value: from }; s.uniforms.uGap = { value: gap }; s.uniforms.uUnder = { value: o.name === 'tee' && over ? .06 : 0 };
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          uniform vec4 uSeat; uniform mat4 uTo, uFrom; uniform float uGap, uUnder; attribute float tuck; // (0 where there is none)
          float seatWide(float t) { return t < .16 ? .086 * sqrt(max(0., 1. - pow((.16 - t) / .16, 2.))) : t < .52 ? mix(.086, .044, smoothstep(.16, .52, t)) : t < .93 ? mix(.044, .027, (t - .52) / .41) : .027 * sqrt(max(0., 1. - pow((t - .93) / .07, 2.))); }`)
          .replace('#include <project_vertex>', `#include <project_vertex>
          float under = .012 * tuck + uUnder * smoothstep(.10, .13, abs((uTo * vec4(position, 1.)).x)); if (under > 0.) { vec4 q = projectionMatrix * (mvPosition - vec4(0., 0., under, 0.)); gl_Position.z = q.z / q.w * gl_Position.w; } // the end of a sleeve never shows through the body it is sewn to, nor a shirt through the cardigan over it`)
          .replace('#include <skinning_vertex>', `#include <skinning_vertex>
          { vec3 g = (uTo * vec4(transformed, 1.)).xyz; float t = (g.z - uSeat.y) / (uSeat.z - uSeat.y);
            if (t > 0. && t < 1.) { float w = seatWide(t) * uSeat.w + uGap; vec2 q = vec2(g.x / w, (g.y - uSeat.x + ${DEEP}) / (${DEEP} + uGap)); float r = pow(pow(abs(q.x), 6.) + pow(max(q.y, 0.), 6.), 1. / 6.);
              if (r < 1. && q.y > -.3) { q /= max(r, .02); g.x = q.x * w; g.y = max(g.y, q.y * (${DEEP} + uGap) + uSeat.x - ${DEEP}); transformed = (uFrom * vec4(g, 1.)).xyz; } } }`);
      };
      c.customProgramCacheKey = () => key + 'seat'; done.set(id, c);
    }
    o.material = done.get(id);
  });
}

/** A dress on a bicycle: cloth from the waist, over the saddle at the back and over the knees in front. skirt: the mesh a kart's rider wears, hidden here but for where its waist is.
 *  Returns what moves it, to be called after each new pose; wind: 0 to 1. */
export function fallingSkirt({ seat, skirt, bones, group, size, girth, hips, rest, own }) {
  const NC = 56, NR = 18, N = NC * NR, FINE = 2, p = Array.from({ length: N }, () => V()), was = p.map(() => V()), at = (j, i) => j * NC + (i + NC) % NC, inv = new THREE.Matrix4(), M = new THREE.Matrix4(), v = V(), w = V(), n96 = 96;
  const pin = () => { for (let j = 0; j < 2; j++) for (let i = 0; i < NC; i++) { const f = i / NC * n96, a = Math.floor(f), row = j * 2 * (n96 + 1); skirt.getVertexPosition(row + a, v); skirt.getVertexPosition(row + a + 1, w); p[at(j, i)].copy(v.lerp(w, f - a)).applyMatrix4(M); } };
  // how long the cloth is between its points: a wide hem, and shorter at the back, clear of the mudguard
  const down = new Float32Array(NC), round = new Float32Array(NR); let ready = false, last = null; const knees = [V(), V()];
  const joint = Object.fromEntries(['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot'].map(k => [k, V()])), legs = [['LeftUpLeg', 'LeftLeg', .083, .062], ['RightUpLeg', 'RightLeg', .083, .062], ['LeftLeg', 'LeftFoot', .062, .046], ['RightLeg', 'RightFoot', .062, .046]].map(([a, b, r, q]) => ({ a: joint[a], b: joint[b], r: r * girth + .006, q: q * girth + .006 })), belly = V(), turn = new THREE.Quaternion(), back = new THREE.Quaternion(), R = hips;
  const look = () => {
    group.updateWorldMatrix(true, true); skirt.bindMatrixInverse.copy(skirt.matrixWorld).invert(); /* (three does this only when it draws) */ inv.copy(group.matrixWorld).invert(); M.multiplyMatrices(inv, skirt.matrixWorld); pin(); for (const k in joint) joint[k].setFromMatrixPosition(bones[k].matrixWorld).applyMatrix4(inv);
    bones.Hips.getWorldQuaternion(turn).premultiply(group.getWorldQuaternion(back).invert()).multiply(back.copy(rest.Hips).invert()); belly.copy(R.off).applyQuaternion(turn).add(v.setFromMatrixPosition(bones.Hips.matrixWorld).applyMatrix4(inv)); back.copy(turn).invert();
  };
  const d = V(), e = V();
  /** Out of the legs, the hips and the saddle. rise: 0 to 1, while it is put on. */
  const clear = (q, o, rise) => {
    let hit = false; v.subVectors(q, belly).applyQuaternion(back); { const l = Math.hypot(v.x / R.x, v.y / R.y, v.z / R.z); if (l < 1 && l > .05) { v.divideScalar(l).applyQuaternion(turn); q.copy(belly).add(v); hit = true; } }
    for (const c of legs) { d.subVectors(c.b, c.a); const t = Math.max(0, Math.min(1, v.subVectors(q, c.a).dot(d) / d.lengthSq())), r = lerp(c.r, c.q, t); e.copy(c.a).addScaledVector(d, t); v.subVectors(q, e); const l = v.length(); if (l < r && l > 1e-5) { q.addScaledVector(v, r / l - 1); hit = true; } }
    const t = (q.z - seat.back + .008) / (seat.nose - seat.back + .016), top = seat.top - (1 - rise) * .5; if (t > 0 && t < 1) { const W = width(t) * seat.wide + .009, H = DEEP + .009, x = q.x / W, y = (q.y - top + DEEP) / H; if (y > -.3) { const r = Math.pow(Math.abs(x) ** 6 + Math.max(0, y) ** 6, 1 / 6); if (r < 1) { const s = 1 / Math.max(r, .05); q.x = x * s * W; q.y = Math.max(q.y, y * s * H + top - DEEP); hit = true; } } }
    if (rise === 1 && seat.wheel && Math.abs(q.x) < .045) { const y = q.y - seat.wheel.y, z = q.z - seat.wheel.z, l = Math.hypot(y, z); if (l < seat.wheel.r && l > .1) { q.y += y * (seat.wheel.r / l - 1); q.z += z * (seat.wheel.r / l - 1); hit = true; } }
    if (hit) o.lerp(q, .45); // cotton doesn't slide much
  };
  const pull = (a, b, l, give, fixed) => { v.subVectors(p[b], p[a]); const n = v.length() || 1; if (n < l && !give) return; const k = (n - l) / n * (n < l ? give : 1); if (fixed) p[b].addScaledVector(v, -k); else { p[a].addScaledVector(v, k * .5); p[b].addScaledVector(v, -k * .5); } };
  function step(dt, time, wind, rise = 1) {
    const keep = Math.exp(-dt * 7), f = 9 * wind * wind;
    for (let j = 2; j < NR; j++) for (let i = 0; i < NC; i++) { const o = at(j, i), q = p[o]; v.subVectors(q, was[o]).multiplyScalar(keep); was[o].copy(q); q.add(v); q.y -= 9.8 * dt * dt; if (f) { const g = Math.sin(time * 11 - j * .7 + i * .45); q.z -= f * (1 + .5 * g) * dt * dt; q.y += f * .35 * g * dt * dt; } }
    for (let r = 0; r < 9; r++) {
      for (let j = 1; j < NR - 1; j++) for (let i = 0; i < NC; i++) pull(at(j, i), at(j + 1, i), down[i], .3, j === 1);
      for (let j = 2; j < NR; j++) for (let i = 0; i < NC; i++) { pull(at(j, i), at(j, i + 1), round[j], .12); pull(at(j, i), at(j, i + 2), round[j] * 2, .1); }
      for (let j = 1; j < NR - 2; j++) for (let i = 0; i < NC; i++) pull(at(j, i), at(j + 2, i), down[i] * 2, .15, j === 1);
      if (r % 2 === 0) for (let j = 2; j < NR; j++) for (let i = 0; i < NC; i++) { const o = at(j, i); clear(p[o], was[o], rise); }
    }
  }
  function putOn() { // the skirt hangs from the waist round straight legs, and they come up inside it
    look(); const mid = V(); for (let i = 0; i < NC; i++) mid.add(p[i]); mid.divideScalar(NC); let c0 = 0; for (let i = 0; i < NC; i++) c0 += p[at(1, i)].distanceTo(p[at(1, i + 1)]) / NC;
    for (let i = 0; i < NC; i++) { const c = Math.cos(i / NC * 2 * PI - PI); down[i] = size * lerp(.40, .56, smooth(c, -.8, .5)) / (NR - 2); } for (let j = 0; j < NR; j++) round[j] = lerp(c0, 1.62 * size / NC, smooth(j / (NR - 1), -.25, 1.05));
    for (let j = 2; j < NR; j++) for (let i = 0; i < NC; i++) { const a = i / NC * 2 * PI - PI, r = round[j] * NC / 2 / PI; p[at(j, i)].set(mid.x + Math.sin(a) * r, p[at(1, i)].y - (j - 1) * down[i] * .97, mid.z + Math.cos(a) * r); }
    for (let k = 0; k < N; k++) was[k].copy(p[k]);
    const end = Object.fromEntries(Object.entries(joint).map(([k, q]) => [k, q.clone()])); for (let k = 0; k <= 90; k++) { const u = smooth(k / 60); for (const S of ['Left', 'Right']) { const h = end[S + 'UpLeg'], n = end[S + 'Leg'], f = end[S + 'Foot'], l = h.distanceTo(n), g = n.distanceTo(f); joint[S + 'Leg'].copy(n).sub(h).multiplyScalar(u).add(v.set(0, -(1 - u) * l, 0)).setLength(l).add(h); joint[S + 'Foot'].copy(f).sub(n).multiplyScalar(u).add(v.set(0, -(1 - u) * g, 0)).setLength(g).add(joint[S + 'Leg']); } step(1 / 60, 0, 0, u); }
    ready = true;
  }
  // drawn with twice as many points each way, on a smooth curve through these
  const nc = NC * FINE, nr = (NR - 1) * FINE + 1, G = new THREE.BufferGeometry(), pos = new THREE.Float32BufferAttribute(nr * (nc + 1) * 3, 3), nor = new THREE.Float32BufferAttribute(nr * (nc + 1) * 3, 3), uv = [], idx = [];
  for (let j = 0; j < nr; j++) for (let i = 0; i <= nc; i++) { uv.push(i / nc * 2, 1 - (Math.min(j / FINE, 1) * .051 + Math.max(0, j / FINE - 1) * .0325) * 1.25); if (i && j) { const o = j * (nc + 1) + i, u = o - nc - 1; idx.push(u - 1, o - 1, u, u, o - 1, o); } }
  G.setAttribute('position', pos); G.setAttribute('normal', nor); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); const cloth = new THREE.Mesh(G, skirt.material); cloth.name = 'falling skirt'; cloth.castShadow = cloth.receiveShadow = true; cloth.frustumCulled = false; group.add(cloth); skirt.visible = false; own.push(G);
  const F = Array.from({ length: nr * nc }, () => V()), T = V(), B = V(), mid = (o, a, b, c, d) => o.copy(b).add(c).multiplyScalar(.5625).addScaledVector(a, -.0625).addScaledVector(d, -.0625);
  const draw = () => {
    for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) { const o = j * 2 * nc + i * 2; F[o].copy(p[at(j, i)]); mid(F[o + 1], p[at(j, i - 1)], p[at(j, i)], p[at(j, i + 1)], p[at(j, i + 2)]); }
    for (let j = 1; j < nr; j += 2) for (let i = 0; i < nc; i++) mid(F[j * nc + i], F[Math.max(0, j - 3) * nc + i], F[(j - 1) * nc + i], F[(j + 1) * nc + i], F[Math.min(nr - 1, j + 3) * nc + i]);
    for (let j = 0, k = 0; j < nr; j++) for (let i = 0; i <= nc; i++, k++) { const a = i % nc, q = F[j * nc + a]; T.subVectors(F[j * nc + (a + 1) % nc], F[j * nc + (a + nc - 1) % nc]); B.subVectors(F[Math.min(nr - 1, j + 1) * nc + a], F[Math.max(0, j - 1) * nc + a]); B.cross(T).normalize(); pos.setXYZ(k, q.x, q.y, q.z); nor.setXYZ(k, B.x, B.y, B.z); }
    pos.needsUpdate = nor.needsUpdate = true;
  };
  return (wind = 0) => {
    const now = U.uTime.value, dt = last === null ? 9 : now - last; last = now; if (!ready || dt < 0 || dt > .5) putOn(); else if (dt > 0) { look(); if (knees[0].distanceTo(joint.LeftLeg) > .04 + dt * 2.5 || knees[1].distanceTo(joint.RightLeg) > .04 + dt * 2.5) putOn(); /* the legs are suddenly elsewhere */ else { const m = Math.min(4, Math.max(1, Math.round(dt * 60))); for (let i = 1; i <= m; i++) step(Math.min(dt / m, 1 / 45), now - dt + dt * i / m, wind); } } else return;
    knees[0].copy(joint.LeftLeg); knees[1].copy(joint.RightLeg); draw();
  };
}

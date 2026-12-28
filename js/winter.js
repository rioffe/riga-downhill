// Winter clothes for the skinned kids: a quilted jacket, a ski suit, a sheepskin coat, a patterned sweater, a flared coat, warm trousers, boots, mittens and a scarf.
// Cut from the knitted sweater and the jeans the models come with, as clothes.js does in summer. Lengths are in metres on a kid of size 1.
import * as THREE from 'three';
import { lerp } from './sim.js';
import { tex, tiled } from './assets.js';
import { U, NOISE } from './render.js';
import { wool, woolMap, stitchNormals, star } from './hats.js';
import { grow, furMaterial } from './fur.js';
import { hangBraids } from './braids.js';
import { SCARF, scarfPath, scarfGeometry, hangScarf } from './scarf.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const rgb = c => { const q = new THREE.Color(c); return `vec3(${[q.r, q.g, q.b].map(x => x.toFixed(4)).join(',')})`; }, n3 = v => `vec3(${v.toArray().map(x => x.toFixed(4)).join(',')})`;
/** The jackets, each made from the model's own sweater. */
export const COATS = ['puffer', 'ski', 'sheep', 'nordic', 'coat'];

/** Cloth with relief: `height` gives metres off the surface and `colour` paints diffuseColor, both at p, a place in the rest pose. J: the joints, for `along`. */
function relief(mat, k, J, height, colour = '') {
  const A = J.LeftArm, E = J.LeftForeArm, H = J.LeftHand;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = position * ${k.toFixed(6)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; ${NOISE}
      /* metres down the arm from the shoulder, or -1 on the body */
      float along(vec3 p){ p.x = abs(p.x); if (p.x < ${(A.x * .88).toFixed(4)} + max(0., ${(A.y - .06).toFixed(4)} - p.y) * .22) return -1.; vec3 e = p - ${n3(E)}; float v = dot(e, ${n3(H.clone().sub(E).normalize())}), l = ${A.distanceTo(E).toFixed(4)}; return v > 0. ? l + v : max(0., l + dot(e, ${n3(E.clone().sub(A).normalize())})); }
      float relief(vec3 p){ float ax = abs(p.x), u = along(p); ${height} }`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 p = vRest; float ax = abs(p.x), u = along(p); ${colour} }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), px = dFdx(vRest), py = dFdy(vRest); float h0 = relief(vRest), hx = relief(vRest + px) - h0, hy = relief(vRest + py) - h0; vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        float slack = min(1., 1.25 * (length(sx) + length(sy)) / max(1e-7, length(px) + length(py))); hx *= slack * slack; hy *= slack * slack; /* cloth squeezed together, as under an arm, is not rougher for it */
        vec3 bent = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2)); normal = normalize(mix(bent, normal, smoothstep(.006, .02, length(px) + length(py)))); }`);
  };
  mat.customProgramCacheKey = () => 'relief' + k.toFixed(6) + height + colour + n3(A) + n3(E); return mat;
}
/** The same line down the arm, for shaping: metres from the shoulder, or -1 on the body. */
const alongArm = J => { const A = J.LeftArm, E = J.LeftForeArm, l = A.distanceTo(E), d1 = E.clone().sub(A).normalize(), d2 = J.LeftHand.clone().sub(E).normalize(), e = V(); return p => { const x = Math.abs(p.x); if (x < A.x * .88 + Math.max(0, A.y - .06 - p.y) * .22) return -1; e.set(x, p.y, p.z).sub(E); const v = e.dot(d2); return v > 0 ? l + v : Math.max(0, l + e.dot(d1)); }; };

const RIDGE = .056; // between two seams of the quilting
const quilt = x => Math.abs(Math.sin(x / RIDGE * PI)) ** .55;
/** How far each coat stands off the body. */
const THICK = { puffer: (y, u) => .010 + .013 * quilt(u < 0 ? y : u), ski: () => .010, sheep: (y, u) => .015 + .003 * Math.sin(y * 70), nordic: () => .006, coat: () => .013 };

/** One round thing after another along a closed line: at(a) -> centre, out, up; shape(a, b) -> [out, up] metres. uv: round the line, round the thing. */
function ring(n, m, put) {
  const pos = [], uv = [], idx = [], p = V(); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { put((i % n) / n * 2 * PI - PI, (j % m) / m * 2 * PI, p); pos.push(p.x, p.y, p.z); uv.push(i / n, j / m); if (i && j) { const o = i * (m + 1) + j, q = o - m - 1; idx.push(q - 1, o - 1, q, q, o - 1, o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, w = m + 1, join = (a, b) => { p.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, p.x, p.y, p.z); N.setXYZ(b, p.x, p.y, p.z); }; for (let j = 0; j <= m; j++) join(j, n * w + j); for (let i = 0; i <= n; i++) join(i * w, i * w + m); return g;
}
/** A band round the neck: r its thickness and h half its height; it stands higher behind, and is open a little at the front. */
const neckRing = (J, out, r, h, n = 56, m = 14) => ring(n, m, (a, b, p) => { const c = Math.cos(a), s = Math.sin(a), sg = Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** .8, R = out + sg * r, y = J.Neck.y + .012 - .022 * c + Math.sin(b) * h * (1 - .25 * Math.max(0, c)); p.set(s * R * .98, y, J.Neck.z + .016 + c * (R * 1.04) - .004); });

// ---------------------------------------------------------------- wool, striped or with stars
const yarn = (cols, rows, S, colour, rx = 1, ry = 1) => { const map = woolMap(cols, rows, S, colour), N = stitchNormals().clone(); N.repeat.set(cols * rx, rows * ry); N.needsUpdate = true; map.repeat.set(rx, ry); return wool({ map, normalMap: N, normalScale: new THREE.Vector2(.9, .9), side: THREE.DoubleSide }); };
/** Latvian mittens: a star on the back of the hand, a checked cuff. x runs round the hand, y from the wrist to the fingertips. */
const mittenYarn = (a, b, lite) => yarn(48, 40, lite ? 6 : 12, (x, y) => { if (y < 13) return (y === 3 || y === 10) || (y > 4 && y < 9 && (x + y) % 4 < 2) ? a : b; const d = y - 24; if (Math.abs(d) <= 7) return star((x % 16) - 8, d) ? a : b; return d === 9 || (d > 9 && (x + d) % 4 === 0) ? a : b; });

/** Mittens over closed hands, on the bones of the hands. Call it when the fingers are bent. */
export function mittens({ model, bones, key, look, mine, size }) {
  model.updateMatrixWorld(true); let skin; model.traverse(o => { if (o.name === 'skin') skin = o; }); if (!skin) return; const names = skin.skeleton.bones.map(b => b.name), { position: P, skinIndex: I, skinWeight: W } = skin.geometry.attributes, { a, b, lite } = look;
  const mat = lite ? once(`mitten${a}${b}`, () => mittenYarn(a, b, true)) : mine(mittenYarn(a, b, false));
  for (const S of ['Left', 'Right']) {
    const hand = bones[S + 'Hand'], geo = once(`mitten${key}${S}`, () => {
      const palm = [], thumb = [], v = V(); for (let i = 0; i < P.count; i++) { let c = 0; for (let q = 1; q < 4; q++) if (W.getComponent(i, q) > W.getComponent(i, c)) c = q; const n = names[I.getComponent(i, c)]; if (!n.startsWith(S + 'Hand')) continue; skin.getVertexPosition(i, v); hand.worldToLocal(skin.localToWorld(v)); (/Thumb/.test(n) ? thumb : palm).push(v.clone()); }
      const tip = hand.worldToLocal(bones[S + 'HandMiddle1'].getWorldPosition(V())).normalize(), parts = [], nor = [];
      for (let i = 0; i < 260; i++) { const y = 1 - 2 * (i + .5) / 260, r = Math.sqrt(1 - y * y), t = i * 2.39996; nor.push(V(Math.cos(t) * r, y, Math.sin(t) * r)); }
      for (const [pts, off, w, h] of [[palm, .006 * size, lite ? 18 : 40, lite ? 12 : 30], [thumb, .0055 * size, lite ? 10 : 20, lite ? 8 : 16]]) {
        const box = new THREE.Box3().setFromPoints(pts), c = box.getCenter(V()), far = nor.map(d => { let m = -9; for (const q of pts) m = Math.max(m, (q.x - c.x) * d.x + (q.y - c.y) * d.y + (q.z - c.z) * d.z); return m + off; });
        const g = new THREE.SphereGeometry(1, w, h), q = g.attributes.position; g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), tip));
        for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); let r = 9; nor.forEach((d, j) => { const e = d.dot(v); if (e > .15) r = Math.min(r, far[j] / e); }); q.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); }
        g.computeVertexNormals(); { const N = g.attributes.normal; for (let j = 0; j <= h; j++) { const x = j * (w + 1), y = x + w; v.set(N.getX(x) + N.getX(y), N.getY(x) + N.getY(y), N.getZ(x) + N.getZ(y)).normalize(); N.setXYZ(x, v.x, v.y, v.z); N.setXYZ(y, v.x, v.y, v.z); } } parts.push(g);
      } return parts;
    });
    for (const g of geo) { const o = new THREE.Mesh(g, mat); o.name = 'mitten'; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; hand.add(o); }
  }
}

// ---------------------------------------------------------------- boots
/** Boots drawn round the legs of legs.glb, by the tools of clothes.js. */
function bootShape(kit, J, moon) {
  const L = kit.toecap(kit.leg(J, .95, 0, -1), J, .003), high = moon ? .285 : .325, N = L.n, c = V(), out = V();
  const p = L.p.map((q, i) => { const v = q.clone(), t = Math.max(0, (q.y - J.LeftFoot.y) / (J.LeftLeg.y - J.LeftFoot.y)); c.lerpVectors(J.LeftFoot, J.LeftLeg, t); const shaft = smooth(q.y, .055, .13), R = (moon ? .069 : .061) + .010 * smooth(q.y, .1, high) + (moon ? .006 * quilt(q.y * 1.15) : 0);
    v.addScaledVector(N[i], moon ? .015 : .011); out.set(q.x - c.x, 0, q.z - c.z); const l = out.length() || 1; out.multiplyScalar(R / l); v.x = lerp(v.x, c.x + out.x, shaft); v.z = lerp(v.z, c.z + .004 + out.z, shaft); if (v.y < .012) v.y = lerp(v.y, -.017, smooth(v.y, .012, -.002)); return v; });
  const idx = []; for (let i = 0; i < L.idx.length; i += 3) { const t = L.idx.slice(i, i + 3); if (t.every(e => L.p[e].y < high + .012)) idx.push(...t); } for (const v of p) v.y = Math.min(v.y, high);
  // weld the seams of the scan, so that felt has none
  const at = new Map(), same = p.map((v, i) => { const id = [L.p[i].x, L.p[i].y, L.p[i].z].map(x => x.toFixed(4)).join(); if (!at.has(id)) at.set(id, i); return at.get(id); }), ix = []; for (let i = 0; i < idx.length; i += 3) { const [x, y, z] = [0, 1, 2].map(e => same[idx[i + e]]); if (x !== y && y !== z && x !== z) ix.push(x, y, z); }
  const cuff = p.length, n = 40, w = L.w.slice(), col = L.c.slice(), t = (high - J.LeftFoot.y) / (J.LeftLeg.y - J.LeftFoot.y), o = V().lerpVectors(J.LeftFoot, J.LeftLeg, t), R = (moon ? .069 : .061) + .010; // a rolled edge at the top
  [[-.014, .0015], [-.012, .005], [-.002, .0065], [.005, .004], [.006, -.001], [.003, -.006], [-.03, -.011]].forEach(([dy, d], i) => { for (let j = 0; j < n; j++) { const a = j / n * 2 * PI; p.push(V(o.x + Math.sin(a) * (R + d), high + dy, o.z + .004 + Math.cos(a) * (R + d))); w.push([0, 1, 0, 0]); col.push([1, 1, 1]); if (i) { const e = cuff + i * n + j, f = cuff + i * n + (j + 1) % n; ix.push(e - n, f - n, e, e, f - n, f); } } });
  return { p, idx: ix, w, c: col };
}

// ---------------------------------------------------------------- the scarf's wool (scarf.js makes the rest)
/** Very bright or very dark yarn hides its own stitches. */
const soften = c => { const q = new THREE.Color(c), h = {}; q.getHSL(h); return '#' + q.setHSL(h.h, h.s * .94, Math.min(.86, Math.max(.09, h.l))).getHexString(); };
/** The same from either end: a border, a row of stars, a border, then stripes. */
const scarfPattern = (x, y) => { x = (x + 32) % 16; if (y < 3) return true; if (y === 4 || y === 24) return x % 2 === 0; if (y > 5 && y < 23) return star(x - 8, y - 14); return y > 25 && (y - 26) % 12 < 6; };

/** The same scarf for a snowman: laid the same way round his neck and hung by the same rules. round(az, y): how far out the snow is; over: how far out the turns lie; up: how much higher they sit in front. */
export function snowScarf({ group, neck, round, over, up, a, b }) {
  const bones = ['Hips', 'Spine', 'Spine1', 'Spine2'].map(n => Object.assign(new THREE.Bone(), { name: n })), pts = new THREE.BufferGeometry(), n = 6; bones.forEach(o => group.add(o)); // (he bends nowhere, but the scarf wants to know)
  pts.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); pts.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).fill(3), 4)); pts.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : 1), 4));
  const body = { geometry: pts, skeleton: new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), bindMatrix: new THREE.Matrix4() }, path = scarfPath({ J: { Neck: V(0, neck, 0) }, AX: 0, chest: round, lift: t => up * Math.max(0, Math.cos(t)), over, mesh: body, k: 1 });
  const rows = Math.round((path.L - 2 * SCARF.fringe) / SCARF.row), p = soften(a), q = soften(b), wind = { value: .05 }; let scarf;
  const drape = hangScarf({ path, geometry: scarfGeometry(path, false), material: yarn(SCARF.cols, rows, 6, (x, y) => scarfPattern(x, Math.min(y, rows - 1 - y)) ? p : q), mesh: body, k: 1, wind, own: [], add: (name, g, m) => { scarf = new THREE.Mesh(g, m); scarf.name = name; scarf.castShadow = scarf.receiveShadow = true; scarf.frustumCulled = false; group.add(scarf); return scarf; } });
  drape(group); scarf.onBeforeRender = () => drape(group); return scarf;
}

/** Turns the odd triangle that faces inwards the right way round: it would catch the light like a chip in the cloth. */
function outward(g) {
  const P = g.attributes.position, N = g.attributes.normal, ix = g.index.array, a = V(), b = V(), c = V(), n = V();
  for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(P, ix[i]); b.fromBufferAttribute(P, ix[i + 1]).sub(a); c.fromBufferAttribute(P, ix[i + 2]).sub(a); b.cross(c).normalize(); if ([0, 1, 2].every(q => n.fromBufferAttribute(N, ix[i + q]).dot(b) < -.1)) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; }
  return g;
}

/** Trousers for legs that swing apart: next to the seam each thigh keeps its own cloth and the seam stays with the hips, so no web is drawn out between them. */
function seated(g, jeans, k, J, reshaped) {
  const P = g.attributes.position, bones = jeans.skeleton.bones, names = bones.map(b => b.name), H = names.indexOf('Hips'), L = names.indexOf('LeftUpLeg'), R = names.indexOf('RightUpLeg'), I = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, m = bones.length, top = J.LeftUpLeg.y, ids = new Map(), of = new Int32Array(n), at = [], w = [], near = [], O = jeans.geometry.attributes.position, sum = [], count = [];
  for (let i = 0; i < n; i++) { // (points of two pieces that meet at a seam count as one, by where they were in the model)
    const q = [O.getX(i), O.getY(i), O.getZ(i)].map(v => v.toFixed(4)).join(); if (ids.has(q)) { of[i] = ids.get(q); sum[of[i]].add(V().fromBufferAttribute(P, i).multiplyScalar(k)); count[of[i]]++; continue; } of[i] = at.length; ids.set(q, at.length); const v = V().fromBufferAttribute(P, i).multiplyScalar(k), a = new Float32Array(m), { x, y } = v; at.push(v); sum.push(v.clone()); count.push(1); w.push(a);
    const e = (1 - smooth(Math.abs(x), .05, .1)) * (1 - smooth(y, top - .02, top + .04)) * smooth(y, top - .3, top - .22), h = smooth(y, top - .15, top - .07), l = smooth(x, -.008, .008); near.push(e);
    for (let c = 0; c < 4; c++) { const b = I.getComponent(i, c); a[b === (x > 0 ? R : L) ? H : b] += W.getComponent(i, c) * (1 - e); } a[H] += e * h; a[L] += e * (1 - h) * l; a[R] += e * (1 - h) * (1 - l);
  }
  at.forEach((v, i) => v.copy(sum[i]).divideScalar(count[i]));
  const by = at.map(() => new Set()), ix = g.index.array, edge = new Map(); for (let i = 0; i < ix.length; i += 3) for (let c = 0; c < 3; c++) { const a = of[ix[i + c]], b = of[ix[i + (c + 1) % 3]]; if (a !== b) { by[a].add(b); by[b].add(a); const q = Math.min(a, b) * 1e5 + Math.max(a, b); edge.set(q, (edge.get(q) || 0) + 1); } }
  const open = new Set(); for (const [q, c] of edge) if (c === 1) { open.add(Math.floor(q / 1e5)); open.add(q % 1e5); }
  for (let t = 0; t < 14; t++) { // evened out, the cloth and what it follows, so that the seam does not crumple
    const a2 = at.map((v, i) => { if (!near[i] || !by[i].size || open.has(i)) return v; const c = V(); for (const j of by[i]) c.add(at[j]); return v.clone().lerp(c.divideScalar(by[i].size), .5 * near[i]); });
    const w2 = w.map((a, i) => { if (!near[i] || !by[i].size || t > 7) return a; const c = new Float32Array(m), f = .5 * near[i]; for (const j of by[i]) for (let b = 0; b < m; b++) c[b] += w[j][b] / by[i].size; for (let b = 0; b < m; b++) c[b] = lerp(a[b], c[b], f); return c; });
    at.splice(0, at.length, ...a2); w.splice(0, w.length, ...w2);
  }
  const ji = new Uint16Array(n * 4), jw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) [...w[of[i]]].map((v, b) => [b, v]).sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([b, v], c, a) => { ji[i * 4 + c] = b; jw[i * 4 + c] = v / a.reduce((s, e) => s + e[1], 0); });
  const out = outward(reshaped(g, k, (v, i) => v.copy(at[of[i]]))); out.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4)); return out;
}

/** Puts winter clothes on. The arguments are those of `wear` in clothes.js, with its tools in `kit`. */
export function wearWinter({ look, k, J, key, braid, part, add, keep, bones, rest, at, size, mats, own, kit }) {
  const { a, b, lite } = look, top = look.top, { knit, knitSleeves, jeans, shoes } = part, arm = alongArm(J), std = o => new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide, ...o }), id = `${top}${a}${b}${key}`;
  // ---- the jacket
  // points that meet at a seam go the same way, or it would gape
  const spot = (p, i) => `${Math.round(p.getX(i) * k * 2e4)},${Math.round(p.getY(i) * k * 2e4)},${Math.round(p.getZ(i) * k * 2e4)}`, seams = once(`wseams${key}`, () => { const m = new Map(); for (const o of [knit, knitSleeves]) if (o) { const p = o.geometry.attributes.position, N = o.geometry.attributes.normal; for (let i = 0; i < p.count; i++) { const id = spot(p, i), n = m.get(id) || m.set(id, V()).get(id); n.x += N.getX(i); n.y += N.getY(i); n.z += N.getZ(i); } } for (const n of m.values()) n.normalize(); return m; });
  const T = THICK[top] || THICK.nordic, puff = (geo, name) => once(`w${top}${name}${key}`, () => { const p = geo.attributes.position; return outward(kit.reshaped(geo, k, (v, i) => { const u = arm(v), end = u > 0 ? smooth(u, .40, .43) : smooth(-v.y, -.765, -.735); v.addScaledVector(seams.get(spot(p, i)), lerp(T(v.y, u), .007, end)); })); });
  knit.geometry = puff(knit.geometry, 'body'); if (knitSleeves) knitSleeves.geometry = puff(knitSleeves.geometry, 'sleeves');
  const A = rgb(a), B = rgb(b), D = rgb(new THREE.Color(a).multiplyScalar(.45)), cuffs = 'u > .405', nylon = 'float wr = (fbm(p.xy * 38. + p.z * 21.) - .5) * .0022;', weave = { normalMap: tiled(tex.hessian_230.nor, 6), normalScale: new THREE.Vector2(.25, .25) };
  const zip = `if (u < 0. && p.z > .0 && ax < .011) { diffuseColor.rgb = ${B} * .8; if (ax < .0042) diffuseColor.rgb = mix(vec3(.12), vec3(.75), step(.5, fract(p.y * 210.)) * step(ax, .0032)); }`;
  const LOOKS = {
    puffer: [() => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .42, sheen: .4, sheenRoughness: .5, sheenColor: new THREE.Color(a).lerp(new THREE.Color('#fff'), .4) }),
      `${nylon} float q = u < 0. ? p.y : u, r = pow(abs(sin(q / ${RIDGE} * 3.14159)), .5); float c = u < 0. ? p.x * 1. : p.z; return r * .009 + wr * r + sin(c * 210. + q * 60.) * .0007 * (1. - r);`,
      `diffuseColor.rgb = ${A}; if (u < 0. ? p.y > 1.176 : u < .062) diffuseColor.rgb = ${B}; float q = u < 0. ? p.y : u, s = abs(fract(q / ${RIDGE} + .5) - .5) * ${RIDGE}; diffuseColor.rgb *= 1. - .45 * smoothstep(.004, .0, s); if (${cuffs} || (u < 0. && p.y < .75)) diffuseColor.rgb = ${D} * (.75 + .5 * abs(sin((p.x + p.z) * 420.))); ${zip}`],
    ski: [() => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .5, sheen: .3, sheenRoughness: .5, sheenColor: new THREE.Color('#fff') }),
      `${nylon} float s = abs(u < 0. ? p.y - .955 : u - .2); return wr * 1.5 - .003 * smoothstep(.006, .0, s) + .0016 * sin(p.y * 330.) * step(abs(p.y - .955), .02) * step(u, 0.);`,
      `diffuseColor.rgb = ${A}; float d = u < 0. ? p.y - 1.075 - ax * .55 : .12 - u; float e = abs(d); if (e < .026) diffuseColor.rgb = ${B}; else if (e > .035 && e < .046) diffuseColor.rgb = ${B}; if (u < 0. && abs(p.y - .955) < .017) diffuseColor.rgb = ${B} * .85; if (${cuffs}) diffuseColor.rgb = ${D}; ${zip}`],
    sheep: [() => std({ roughness: .97, ...weave }),
      'return (fbm(p.xy * 26. + p.z * 17.) - .5) * .006 + (vn(p.xy * 420.) - .5) * .0005;',
      `vec3 hide = vec3(.30, .145, .062) * (.78 + .5 * fbm(p.xy * 13. + p.z * 9.)), fleece = vec3(.80, .70, .54) * (.62 + .5 * vn(p.xy * 260. + p.z * 190.)); diffuseColor.rgb = hide; float edge = .012 + .005 * vn(vec2(p.y * 90., 3.)); bool front = u < 0. && p.z > 0.;
       if (${cuffs} || (u < 0. && p.y < .757) || (front && p.x < edge && p.x > -edge)) diffuseColor.rgb = fleece; else { float s = min(min(abs(u - .012), front ? abs(abs(p.x) - .026) : 1.), u < 0. ? min(abs(p.y - .772), abs(p.y - 1.17)) : abs(u - .39)); if (s < .0011) diffuseColor.rgb = vec3(.62, .42, .22); }
       if (front) { float q = mod(p.y - .80, .098) - .049; vec2 t = vec2(p.x, q); if (p.y > .8 && p.y < 1.19) { if (abs(q) < .0032 && ax < .042) diffuseColor.rgb = vec3(.09, .045, .02); if (abs(q) < .0062 * (1. - .5 * smoothstep(.0, .016, abs(p.x - .014))) && abs(p.x - .014) < .016) diffuseColor.rgb = vec3(.62, .45, .25); } vec2 w = vec2(ax - .088, p.y - .87); if (abs(w.x) < .036 && abs(w.y) < .034 && (abs(w.x) > .0335 || abs(w.y) > .0315)) diffuseColor.rgb = vec3(.62, .42, .22); }`],
    coat: [() => std({ roughness: 1, ...weave }),
      'return (fbm(p.xy * 21. + p.z * 13.) - .5) * .004 + (vn(p.xy * 600. + p.z * 500.) - .5) * .0007;',
      `if (u < 0. && p.y < .975) discard; diffuseColor.rgb = ${A} * (.84 + .3 * vn(p.xy * 330. + p.z * 280.)); if (${cuffs}) diffuseColor.rgb = vec3(.82, .76, .67) * (.6 + .5 * vn(p.xy * 300. + p.z * 200.)); if (u < 0. && p.z > 0.) { if (abs(p.x - .03) < .0009) diffuseColor.rgb *= .35; for (int s = 0; s < 2; s++) { vec2 q = vec2(p.x - (s == 0 ? .013 : -.05), mod(p.y - .02, .075) - .0375); float r = length(q); if (r < .0098 && p.y > .98 && p.y < 1.2) diffuseColor.rgb = r < .0035 && abs(abs(q.x) - .0016) < .0009 ? vec3(.03) : ${B} * (.75 + .4 * smoothstep(.0098, .004, r)); } }`],
  };
  if (LOOKS[top]) { const [make, h, c] = LOOKS[top], m = keep('w' + id, () => relief(make(), k, J, h, c)); knit.material = m; if (knitSleeves) knitSleeves.material = m; }

  // ---- trousers, drawn in to go into the boots
  const cloth = { puffer: '#26304a', ski: a, sheep: '#3b342f', nordic: '#2d3a52', coat: '#4a3b46' }[top] || '#2b3550', coat = top === 'coat', slim = coat ? -.002 : .007;
  const seat = v => { const c = J.LeftUpLeg.y - .18; v.y += .085 * smooth(v.y, c - .17, c) * (1 - smooth(v.y, c + .06, c + .2)) * (1 - smooth(Math.abs(v.x), .015, .075)); }; // the seam between the legs, up to where it belongs
  jeans.geometry = once(`wtrousers${coat}${key}`, () => { const N = jeans.geometry.attributes.normal, n = V(), c = V(); return seated(outward(kit.reshaped(jeans.geometry, k, (v, i) => { seat(v); v.addScaledVector(n.fromBufferAttribute(N, i), slim); const s = v.x < 0 ? 'Right' : 'Left', t = (v.y - J[s + 'Foot'].y) / (J[s + 'Leg'].y - J[s + 'Foot'].y); if (coat && t > 1.1) { const u = Math.min(1, (v.y - J[s + 'Leg'].y) / (J[s + 'UpLeg'].y - J[s + 'Leg'].y)), f = lerp(1, .74, smooth(v.y, .455, .53)); c.lerpVectors(J[s + 'Leg'], J[s + 'UpLeg'], u); v.x = c.x + (v.x - c.x) * f; v.z = c.z + (v.z - c.z) * f; } /* thinner where the coat hides them, so they stay under it */ if (t > 1.45) return; c.lerpVectors(J[s + 'Foot'], J[s + 'Leg'], t); const x = v.x - c.x, z = v.z - c.z - .004, r = Math.hypot(x, z), to = lerp(.056, .095, smooth(v.y, .335, .44)), f = lerp(Math.min(1, to / r), 1, smooth(t, 1, 1.45)); v.x = c.x + x * f; v.z = c.z + .004 + z * f; })), jeans, k, J, kit.reshaped); });
  jeans.material = keep(`wtrousers${id}`, () => relief(coat ? std({ roughness: 1, ...weave }) : new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .62, sheen: .25, sheenColor: new THREE.Color('#fff') }), k, J, coat ? 'return .0006 * sin(p.x * 900.);' : 'return (fbm(p.xy * vec2(34., 22.) + p.z * 20.) - .5) * .0055;', `if (p.y < .27) discard; diffuseColor.rgb = ${rgb(cloth)}; ${top === 'ski' ? `if (p.x * sign(p.x) > ${(J.LeftUpLeg.x + .045).toFixed(3)} && abs(p.z - .015) < .017) diffuseColor.rgb = ${B};` : ''} ${coat ? '' : 'if (p.z > .03 && abs(p.y - .42) < .062) diffuseColor.rgb *= .72;'}`));

  // ---- boots
  if (shoes && kit.hasLegs()) {
    const moon = look.boots === 'moon'; shoes.geometry = once(`boots${moon}${key}`, () => kit.pair(bootShape(kit, J, moon), shoes.skeleton, k));
    shoes.material = keep(`boots${moon}${moon ? a + b : a}${key}`, () => relief(moon ? new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .38, sheen: .3, sheenColor: new THREE.Color('#fff') }) : std({ roughness: 1 }), k, J,
      moon ? 'return pow(abs(sin(p.y * 64.4)), .5) * .005 * smoothstep(.05, .09, p.y);' : 'return (fbm(p.xy * 60. + p.z * 50.) - .5) * .003 + (vn(p.xy * 700. + p.z * 600.) - .5) * .0008;',
      moon ? `diffuseColor.rgb = p.y < .006 ? vec3(.72) * (.55 + .45 * step(.4, fract((p.x + p.z) * 90.))) : p.y < .06 ? ${rgb(new THREE.Color(b).multiplyScalar(.8))} : ${A}; if (p.y > .165 && p.y < .205) diffuseColor.rgb = ${B}; if (p.y > .272) diffuseColor.rgb = ${D};`
        : `diffuseColor.rgb = p.y < .008 ? vec3(.022, .02, .02) : vec3(.20, .185, .17) * (.72 + .56 * fbm(p.xy * 90. + p.z * 80.)); float an = atan(p.x - sign(p.x) * ${J.LeftFoot.x.toFixed(3)}, p.z) * 2.5465; if (p.y > .258 && p.y < .3) { vec2 q = vec2(abs(fract(an) - .5) * 11., abs(p.y - .279) / .0036); q = floor(q); if ((abs(q.x - q.y) < 1.5 && q.x + q.y > 1.) || q.x + q.y < 1.) diffuseColor.rgb = ${A}; if (q.y == 5.) diffuseColor.rgb = ${B}; }`));
  }
  if (part.hems) part.hems.visible = false;

  // ---- a flared skirt to the coat, and a belt
  if (coat) {
    const s = once(`wskirt${key}${!look.stands}`, () => { const g = kit.skirt(!look.stands), N = g.attributes.normal, n = V(); return kit.reshaped(g, k, (v, i) => v.addScaledVector(n.fromBufferAttribute(N, i), .013)); });
    add('skirt', s, keep('wskirt' + id, () => relief(LOOKS.coat[0](), k, J, LOOKS.coat[1], `u = -1.; diffuseColor.rgb = ${A} * (.84 + .3 * vn(p.xy * 330. + p.z * 280.)); if (p.y < .452) diffuseColor.rgb = vec3(.82, .76, .67) * (.6 + .5 * vn(p.xz * 300. + p.y * 200.));`)), jeans); add('belt', once(`wbelt${key}`, () => kit.belt(.0135)), keep('wbelt' + b, () => std({ color: b, roughness: .55 })), part.tee || knit);
  }

  // ---- what lies round the neck, on the bones of the chest
  const hang = new THREE.Group(); hang.quaternion.copy(rest.Spine2).invert(); hang.position.copy(at.Spine2).negate().applyQuaternion(hang.quaternion); bones.Spine2.add(hang);
  const pin = (g, mat, name) => { const o = new THREE.Mesh(g, mat); o.name = name; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.scale.setScalar(size); hang.add(o); return o; };
  if (top === 'sheep' || coat) { const c = coat ? '#e9e0d2' : '#d8c4a0'; pin(once(`furcollar${key}${lite}${look.scarf !== 'no'}`, () => look.scarf !== 'no' ? grow(neckRing(J, .08, .01, .024, lite ? 28 : 56, lite ? 8 : 14), .006, 4) : grow(neckRing(J, .083, .019, .03, lite ? 28 : 56, lite ? 8 : 14), .017, lite ? 6 : 14)), once('furcollar' + c, () => furMaterial(c, [170, 48])), 'collar'); }
  else if (top !== 'nordic') pin(once(`collar${key}${lite}`, () => neckRing(J, .083, .012, .031, lite ? 28 : 56, 14)), knit.material.userData.collar ||= (x => (lite || own.push(x), x))(new THREE.MeshPhysicalMaterial({ color: top === 'puffer' ? b : a, roughness: .45, sheen: .3, side: THREE.DoubleSide })), 'collar');

  // ---- the scarf
  const wind = { value: 0 }; let drape;
  const over = top === 'nordic' ? .075 : .093, chest = once(`scarfhull${key}${top}`, () => kit.hull(knit)); let ring = [];
  if (look.scarf !== 'no') {
    const lift = once(`scarflift${key}${top}`, () => { // it rests on the coat: higher where the collar and shoulders are
      const n = 48, q = over + .012, l = Array.from({ length: n }, (_, i) => { const t = i / n * 2 * PI, c = Math.cos(t), x = Math.sin(t) * q, z = J.Neck.z + .014 + c * q * 1.05 - kit.AX, y = J.Neck.y - .012 - .03 * Math.max(0, c) + .012 * Math.max(0, -c), az = Math.atan2(x, z), far = Math.hypot(x, z); let u = 0; while (u < .041 - .013 * c && chest(az, y + u) > far) u += .004; return u; });
      const soft = l.map((_, i) => { let a = 0, w = 0; for (let d = -5; d <= 5; d++) { const g = Math.exp(-d * d / 9); a += g * Math.max(l[(i + d + n) % n], l[i] * .8); w += g; } return a / w; });
      return t => { const u = ((t / (2 * PI)) % 1 + 1) % 1 * n, i = u | 0; return lerp(soft[i % n], soft[(i + 1) % n], u - i); }; });
    const path = once(`scarfpath${key}${top}`, () => scarfPath({ J, AX: kit.AX, chest, lift, over, mesh: knit, k })), rows = Math.round((path.L - 2 * SCARF.fringe) / SCARF.row);
    const make = () => yarn(SCARF.cols, rows, lite ? 6 : Math.min(12, Math.floor(4096 / rows)), (() => { const p = soften(a), q = soften(b); return (x, y) => scarfPattern(x, Math.min(y, rows - 1 - y)) ? p : q; })()), base = lite ? once(`scarfyarn${a}${b}${rows}`, make) : make(); if (!lite) own.push(base, base.map, base.normalMap);
    drape = hangScarf({ path, geometry: once(`scarfband${key}${top}${lite}`, () => scarfGeometry(path, lite)), material: base.clone(), add, mesh: knit, k, wind, own });
    for (let i = path.a; i < path.b; i++) ring.push({ c: path.P[i], q: path.Q[i], thick: .018, high: .037 });
  }
  else if (top !== 'nordic') for (let i = 0; i < 28; i++) { const t = i / 28 * 2 * PI, c = Math.cos(t), fur = top === 'sheep' || coat ? .03 : .012; ring.push({ c: V(Math.sin(t) * .083, J.Neck.y + .012 - .022 * c, J.Neck.z + .012 + c * .086), q: V(Math.sin(t), 0, c), thick: fur, high: .02 + fur }); } // the collar
  if (part.hair?.geometry.attributes.free) { const scarf = drape, braids = hangBraids({ hair: part.hair, k, J, size, AX: kit.AX, start: braid, once, key: key + (look.hat || 'helmet'), coat: chest, ring, arm: { puffer: .078, sheep: .074 }[top] || .066, add, mesh: knit, wind, own }); drape = g => { scarf?.(g); braids(g); }; }
  return { wind, drape };
}

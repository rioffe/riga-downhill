// Faces that move: blinks, smiles, frowns. The shapes and the teeth are Humanoit's own, taken from one full export by tools/faces.mjs; as all the heads are
// one head, they are fitted here to everybody, on top of the face each was given in faces.js. Only the trailers ask for them (a look with `acts`).
import * as THREE from 'three';
import { warp } from './faces.js';

const V = () => new THREE.Vector3(); let D = null;
/** Has to be there before anybody with `acts` is made. */
export async function loadExpressions() {
  const b = await fetch(new URL('../assets/expressions.bin', import.meta.url)).then(r => r.arrayBuffer()), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), get = (T, [at, len]) => new T(b.slice(4 + n + at, 4 + n + at + len * T.BYTES_PER_ELEMENT));
  D = { shapes: H.shapes }; for (const [k, p] of Object.entries(H.parts)) {
    const pos = get(Float32Array, p.pos), moves = {}, turns = {}; for (const [s, [i, d, t]] of Object.entries(p.moves)) { const I = get(Uint16Array, i), all = (T, a, k) => { const Q = get(T, a), r = new Float32Array(pos.length); I.forEach((q, e) => { for (let c = 0; c < 3; c++) r[q * 3 + c] = Q[e * 3 + c] * k; }); return r; }; moves[s] = all(Int16Array, d, 1e-5); if (t) turns[s] = all(Int8Array, t, 1 / 60); }
    D[k] = { pos, uv: get(Float32Array, p.uv), moves, turns, ...(p.idx && { idx: get(Uint16Array, p.idx), nor: get(Int8Array, p.nor), col: get(Uint8Array, p.col) }) };
  }
}

/** For every vertex (h: where it is in the plain head, uv) the vertices of the export it goes with: [index, weight]... The skin's and the eyes' are found by their place in the picture, hairs by the nearest. */
function match(part, h, uv, hairs) {
  const P = D[part], n = h.length / 3, out = Array(n), C = hairs ? .002 : .004, cells = new Map(), key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + c + 512, uvs = new Map(), uk = (u, v) => Math.round(u * 8192) * 65536 + Math.round(v * 8192);
  for (let i = 0; i < P.pos.length / 3; i++) { const k = key(...[0, 1, 2].map(c => Math.floor(P.pos[i * 3 + c] / C))); cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i]); if (!hairs) { const q = uk(P.uv[i * 2], P.uv[i * 2 + 1]); uvs.has(q) ? uvs.get(q).push(i) : uvs.set(q, [i]); } }
  const far = (i, j) => Math.hypot(h[i * 3] - P.pos[j * 3], h[i * 3 + 1] - P.pos[j * 3 + 1], h[i * 3 + 2] - P.pos[j * 3 + 2]); let by = 0, none = 0;
  for (let i = 0; i < n; i++) {
    if (Number.isNaN(h[i * 3])) continue; let best = [];
    if (!hairs) { const u = uv.getX(i), v = uv.getY(i); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of uvs.get(uk(u + a / 8192, v + b / 8192)) || []) { const e = Math.hypot(P.uv[j * 2] - u, P.uv[j * 2 + 1] - v) * 100 + far(i, j); if (far(i, j) < .02 && (!best.length || e < best[0][1])) best = [[j, e]]; } if (best.length) { best[0][1] = 1; by++; } }
    if (!best.length && hairs) { const at = [0, 1, 2].map(c => Math.floor(h[i * 3 + c] / C)), near = []; for (let r = 1; r < 4 && near.length < 4; r++) { near.length = 0; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) for (const j of cells.get(key(at[0] + a, at[1] + b, at[2] + c)) || []) near.push([j, far(i, j)]); } near.sort((a, b) => a[1] - b[1]); const some = near.slice(0, 6), w = some.map(q => 1 / (q[1] + 3e-4)), t = w.reduce((a, b) => a + b, 0); best = some.map((q, e) => [q[0], w[e] / t]); }
    if (!best.length) none++; out[i] = best;
  }
  return Object.assign(out, { by, none });
}
/** Morph targets for one mesh. U: from its stored vertices to the head as in `warp`, f: the face, or null. */
function give(mesh, part, U, f) {
  const g = mesh.geometry, P = g.attributes.position, n = P.count, p = V(), q = V(), back = new THREE.Matrix3().setFromMatrix4(U.clone().invert()), h = g.userData.plain || new Float32Array(n * 3); if (!g.userData.plain) for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i).applyMatrix4(U); if (p.y < -.13) p.set(NaN, NaN, NaN); p.toArray(h, i * 3); }
  const pairs = match(part, h, g.attributes.uv, part === 'lashes'), names = D.shapes.filter(s => D[part].moves[s]), morph = [];
  for (const s of names) {
    const M = D[part].moves[s], a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { if (!pairs[i]?.length) continue; p.set(0, 0, 0); for (const [j, w] of pairs[i]) { p.x += M[j * 3] * w; p.y += M[j * 3 + 1] * w; p.z += M[j * 3 + 2] * w; } if (p.lengthSq() < 1e-10) continue; q.fromArray(h, i * 3); p.add(q); if (f) { warp(p, f); warp(q, f); } p.sub(q).applyMatrix3(back).toArray(a, i * 3); }
    const b = new THREE.BufferAttribute(a, 3); b.name = s; morph.push(b);
  }
  g.morphAttributes.position = morph; g.morphTargetsRelative = true;
  if (part === 'skin') { // how each shape turns the skin
    const turn = new THREE.Matrix3().getNormalMatrix(U.clone().invert());
    g.morphAttributes.normal = names.map(s => { const M = D.skin.turns[s], r = new Float32Array(n * 3); for (let i = 0; i < n; i++) if (pairs[i]?.length) { const j = pairs[i][0][0] * 3; p.set(M[j], M[j + 1], M[j + 2]); const l = p.length(); if (l > .02) p.applyMatrix3(turn).normalize().multiplyScalar(l).toArray(r, i * 3); } return new THREE.BufferAttribute(r, 3); });
  }
  mesh.updateMorphTargets(); return pairs;
}

/** Teeth and gums for the face f, in metres from the head's joint for a head of size 1. */
function dentures(f) {
  const T = D.teeth, n = T.pos.length / 3, g = new THREE.BufferGeometry(), p = V(), q = V(), pos = T.pos.slice(), names = Object.keys(T.moves); if (f) for (let i = 0; i < n; i++) { p.fromArray(pos, i * 3); warp(p, f); p.toArray(pos, i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(T.nor, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(T.col, 3, true)); g.setIndex(new THREE.BufferAttribute(T.idx, 1)); g.morphTargetsRelative = true;
  g.morphAttributes.position = names.map(s => { const r = new Float32Array(n * 3); for (let i = 0; i < n; i++) { q.fromArray(T.pos, i * 3); p.fromArray(T.moves[s], i * 3).add(q); if (f) { warp(p, f); warp(q, f); } p.sub(q).toArray(r, i * 3); } const b = new THREE.BufferAttribute(r, 3); b.name = s; return b; }); return g;
}
/** Teeth lie in the shade of the lips, which is too small for the shadows to know of: they are matt, a little darker, and the sun hardly reaches them. */
const enamel = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { float l = dot(diffuseColor.rgb, vec3(.3, .59, .11)), w = smoothstep(.06, .0, diffuseColor.r - diffuseColor.b - .22); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.03, 1., .95), .75 * w); }').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= .4; reflectedLight.indirectDiffuse *= .68; reflectedLight.directSpecular *= 0.; reflectedLight.indirectSpecular *= .2;'); }; m.customProgramCacheKey = () => 'enamel'; return m; };
const sets = new WeakMap();
/** Lets a model act. source: the model as loaded, at rest; model: the copy of it that will be shown. f: its face. Returns a function that puts a mood on it: {smileL: .6, jaw: .2...}, `blink` and `smile` being both sides at once. */
export function expressive(source, f, build) {
  if (!D) return null; source.updateMatrixWorld(true); let joint; source.traverse(o => { if (o.name === 'Head' && o.isBone) joint = o; }); const hs = build.size * build.head, J = joint.getWorldPosition(V()), toHead = new THREE.Matrix4().makeScale(1 / hs, 1 / hs, 1 / hs).multiply(new THREE.Matrix4().makeTranslation(-J.x, -J.y, -J.z));
  if (!sets.has(source)) {
    const info = {}; source.traverse(o => { if (o.isSkinnedMesh && /^(skin|eyes|lashes)$/.test(o.name)) { const r = give(o, o.name, new THREE.Matrix4().multiplyMatrices(o.skeleton.bones[0].matrixWorld, o.skeleton.boneInverses[0]).premultiply(toHead), f); info[o.name] = [r.by, r.none]; } });
    sets.set(source, { teeth: dentures(f), material: enamel(), at: joint.matrixWorld.clone().invert().multiply(toHead.clone().invert()), info });
  }
  const s = sets.get(source); expressive.info = s.info;
  return model => {
    const teeth = new THREE.Mesh(s.teeth, s.material), all = [teeth]; teeth.name = 'teeth'; teeth.matrixAutoUpdate = false; teeth.matrix.copy(s.at); teeth.frustumCulled = false; teeth.visible = false; teeth.receiveShadow = true; model.traverse(o => { if (o.name === 'Head' && o.isBone) o.add(teeth); if (o.isMesh && o !== teeth && /^(skin|eyes|lashes)$/.test(o.name)) all.push(o); });
    return m => { const w = { ...m }; if (m.blink != null) { w.blinkL = Math.max(w.blinkL || 0, m.blink); w.blinkR = Math.max(w.blinkR || 0, m.blink); } if (m.smile != null) { w.smileL = (w.smileL || 0) + m.smile; w.smileR = (w.smileR || 0) + m.smile; }
      for (const o of all) for (const [k, i] of Object.entries(o.morphTargetDictionary || {})) o.morphTargetInfluences[i] = w[k] || 0; teeth.visible = (w.jaw || 0) + (w.upper || 0) + (w.lower || 0) + (w.funnel || 0) + (w.smileL || 0) + (w.smileR || 0) > .05; };
  };
}

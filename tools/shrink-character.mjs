// Turns a Humanoit "Game-ready GLB" (tens of MB) into the small assets/kid.glb the game loads.
//   node tools/shrink-character.mjs <export.glb> <out.glb> <folder with node_modules/{three,meshoptimizer}> [lite] [size=1] [girth=1] [head=1] [scalp=#rrggbb] [tops=tee,knit,flannel wardrobe=<folder>]
// `hair=none` leaves the hair out and `only=hair` writes just that, grey, for the game to colour and swap. `face=<other.glb>:0.5`
// blends towards another export of the same body for a new face.
// `tops` are the shirts to include; the game shows one. The T-shirt is the export's own. The others come from exports of the same
// body in the wardrobe folder: knit.glb wears the Slouch knit. A flannel is that shape in plaid, with a collar.
// The clothes are fitted to one body, so everybody wears that one; size, girth (torso and limbs) and head reshape it here.
// `lite` makes the version for people beside the road, seen from a few metres at best.
// Needs ffmpeg on the PATH for the textures. Keeps only what the camera can see: no teeth, no facial
// shape keys, no skin far underneath the clothes.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [src, out, deps, ...opts] = process.argv.slice(2), lite = opts.includes('lite'), num = (k, d) => +(opts.find(o => o.startsWith(k + '='))?.split('=')[1] ?? d), S_ = num('size', 1), GIRTH = num('girth', 1), HEAD = num('head', 1), few = (a, b) => lite ? b : a, req = createRequire(resolve(deps, 'x.js'));
const THREE = await import(pathToFileURL(req.resolve('three')).href.replace('three.cjs', 'three.module.js'));
const { MeshoptSimplifier: S } = await import(pathToFileURL(req.resolve('meshoptimizer')).href);
await S.ready;

// ---- read
let J, bin; const open = f => { const buf = readFileSync(f), jl = buf.readUInt32LE(12); J = JSON.parse(buf.subarray(20, 20 + jl)); bin = buf.subarray(28 + jl); }; open(src);
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function read(i) {
  const a = J.accessors[i], v = J.bufferViews[a.bufferView], T = TYPES[a.componentType], n = SIZE[a.type], w = T.BYTES_PER_ELEMENT, stride = v.byteStride || n * w, o = (v.byteOffset || 0) + (a.byteOffset || 0), r = new Float32Array(a.count * n);
  const k = a.normalized ? { 5121: 255, 5123: 65535, 5120: 127, 5122: 32767 }[a.componentType] : 1, dv = new DataView(bin.buffer, bin.byteOffset), get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  for (let e = 0; e < a.count; e++) for (let c = 0; c < n; c++) r[e * n + c] = dv[get](o + e * stride + c * w, true) / k;
  return r;
}
const world = [], M4 = () => new THREE.Matrix4();
(function walk(i, p) { const n = J.nodes[i], m = n.matrix ? M4().fromArray(n.matrix) : M4().compose(new THREE.Vector3(...n.translation || [0, 0, 0]), new THREE.Quaternion(...n.rotation || [0, 0, 0, 1]), new THREE.Vector3(...n.scale || [1, 1, 1])); world[i] = p.clone().multiply(m); for (const c of n.children || []) walk(c, world[i]); })(J.scenes[0].nodes[0], M4());
for (const r of J.scenes[0].nodes.slice(1)) world[r] = M4();
const joints = J.skins[0].joints, bone = joints.map(i => J.nodes[i].name.replace(/^mixamorig:?/, '')), at = Object.fromEntries(bone.map((b, i) => [b, new THREE.Vector3().setFromMatrixPosition(world[joints[i]])]));
{ let worst = 0; for (const s of J.skins) { if (s.joints.join() !== joints.join()) throw Error('skins differ'); const ib = read(s.inverseBindMatrices); s.joints.forEach((q, i) => { const m = world[q].clone().multiply(M4().fromArray(ib, i * 16)).elements; for (let k = 0; k < 16; k++) worst = Math.max(worst, Math.abs(m[k] - (k % 5 ? 0 : 1))); }); } console.log('rest pose vs bind pose, largest difference', worst.toFixed(5)); if (worst > .01) throw Error('The export is posed; expected a neutral pose.'); }

/** One primitive as plain arrays, everything skinned to the shared skeleton. */
const mix = opts.find(o => o.startsWith('face='))?.slice(5).split(':'), onlyHair = opts.includes('only=hair');
function part(meshName, matName) {
  const out = part_(meshName, matName); if (!mix || !/body|eye|brow|lashes/i.test(meshName)) return out;
  const keep = [J, bin]; open(mix[0]); const other = part_(meshName, matName); [J, bin] = keep;
  out.forEach((g, i) => { const o = other[i]; if (o?.pos.length !== g.pos.length) throw Error(`${meshName} differs between the two exports`); for (const k of ['pos', 'nor']) for (let q = 0; q < g[k].length; q++) g[k][q] += (o[k][q] - g[k][q]) * +mix[1]; }); return out;
}
function part_(meshName, matName) {
  const node = J.nodes.find(n => n.name === meshName && n.mesh != null), out = [], ni = J.nodes.indexOf(node);
  for (const p of J.meshes[node.mesh].primitives) {
    const mat = J.materials[p.material]; if (matName && mat.name !== matName) continue;
    if ((mat.pbrMetallicRoughness?.baseColorFactor?.[3] ?? 1) === 0) continue; // hidden in the editor
    const A = p.attributes, g = { mat, pos: read(A.POSITION), nor: read(A.NORMAL), uv: read(A.TEXCOORD_0), col: A.COLOR_0 != null ? read(A.COLOR_0) : null, colN: A.COLOR_0 != null ? SIZE[J.accessors[A.COLOR_0].type] : 0, idx: Uint32Array.from(read(p.indices)) };
    const n = g.pos.length / 3;
    if (A.JOINTS_0 != null) { g.ji = read(A.JOINTS_0); g.jw = read(A.WEIGHTS_0); }
    else { const h = bone.indexOf('Head'), m = world[ni], nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(); g.ji = new Float32Array(n * 4); g.jw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { v.fromArray(g.pos, i * 3).applyMatrix4(m).toArray(g.pos, i * 3); v.fromArray(g.nor, i * 3).applyMatrix3(nm).normalize().toArray(g.nor, i * 3); g.ji[i * 4] = h; g.jw[i * 4] = 1; } }
    out.push(g);
  }
  return out;
}
const vertexColor = (g, k = 1) => { const n = g.pos.length / 3, f = g.mat.pbrMetallicRoughness.baseColorFactor || [1, 1, 1, 1], c = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) c[i * 3 + q] = Math.min(1, f[q] * k * (g.col ? g.col[i * g.colN + q] : 1)); g.col = c; g.colN = 3; return g; };
const keepTris = (g, f) => { const o = []; for (let i = 0; i < g.idx.length; i += 3) if (f(g.idx[i], g.idx[i + 1], g.idx[i + 2])) o.push(g.idx[i], g.idx[i + 1], g.idx[i + 2]); g.idx = Uint32Array.from(o); return g; };
function compact(g, smooth = false) { // also welds vertices that are identical in every attribute; on smooth surfaces normals needn't match
  const map = new Map(), n = g.pos.length / 3, to = new Int32Array(n).fill(-1), from = [], q = (a, s, i, k) => { let r = ''; for (let c = 0; c < s; c++) r += Math.round(a[i * s + c] * k) + ','; return r; };
  g.idx = g.idx.map(i => { if (to[i] < 0) { const key = q(g.pos, 3, i, 1e5) + (smooth ? '' : q(g.nor, 3, i, 60)) + q(g.uv, 2, i, 2048) + (g.col ? q(g.col, g.colN, i, 100) : ''); let t = map.get(key); if (t == null) { t = from.length; map.set(key, t); from.push(i); } to[i] = t; } return to[i]; });
  const pick = (a, s) => { const r = new Float32Array(from.length * s); from.forEach((f, i) => { for (let c = 0; c < s; c++) r[i * s + c] = a[f * s + c]; }); return r; };
  g.pos = pick(g.pos, 3); g.nor = pick(g.nor, 3); g.uv = pick(g.uv, 2); g.ji = pick(g.ji, 4); g.jw = pick(g.jw, 4); if (g.col) g.col = pick(g.col, g.colN); return g;
}
function join_(list) { const r = { idx: [], base: 0 }, keys = ['pos', 'nor', 'uv', 'ji', 'jw', ...(list[0].col ? ['col'] : [])]; for (const k of keys) { r[k] = new Float32Array(list.reduce((s, g) => s + g[k].length, 0)); let o = 0; for (const g of list) { r[k].set(g[k], o); o += g[k].length; } } for (const g of list) { for (const i of g.idx) r.idx.push(i + r.base); r.base += g.pos.length / 3; } r.idx = Uint32Array.from(r.idx); r.colN = list[0].colN; return r; }
function simplify(g, tris, weights = .5, smooth = false) {
  compact(g, smooth); const before = g.idx.length / 3; if (before <= tris) return g;
  const n = g.pos.length / 3, at = new Float32Array(n * 5); for (let i = 0; i < n; i++) { at.set(g.nor.subarray(i * 3, i * 3 + 3), i * 5); at.set(g.uv.subarray(i * 2, i * 2 + 2), i * 5 + 3); }
  const [idx, err] = S.simplifyWithAttributes(g.idx, g.pos, 3, at, 5, [weights, weights, weights, weights, weights], null, tris * 3, few(.02, .06), []);
  g.idx = idx; console.log('  simplified', before, '->', idx.length / 3, 'error', err.toFixed(4)); return compact(g, smooth);
}
const islands = (g, every) => { compact(g); const p = Array.from({ length: g.pos.length / 3 }, (_, i) => i), f = i => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; }; for (let i = 0; i < g.idx.length; i += 3) { p[f(g.idx[i])] = f(g.idx[i + 1]); p[f(g.idx[i + 1])] = f(g.idx[i + 2]); } const id = new Map(); return compact(keepTris(g, a => { const r = f(a); if (!id.has(r)) id.set(r, id.size); return id.get(r) % every === 0; })); };

// The shirt gets the game's own painted texture: u runs around the chest (the number, in the middle, goes on the back), v from hem to collar.
// Sleeves and hems sample a plain patch and the collar samples the contrast stripe along the texture's top edge.
function shirt(list, tris = few(6500, 1400), flat = { sleeves: [.1, .3], collar: [.1, .995], trim: [.1, .3] }) {
  let lo = 9, hi = -9; for (const g of list) for (let i = 1; i < g.pos.length; i += 3) { lo = Math.min(lo, g.pos[i]); hi = Math.max(hi, g.pos[i]); }
  const g = simplify(join_(list.map(q => { for (let i = 0; i < q.uv.length / 2; i++) { const f = flat[q.mat.name]; q.uv[i * 2] = f ? f[0] : .5; q.uv[i * 2 + 1] = f ? f[1] : .06 + .9 * (q.pos[i * 3 + 1] - lo) / (hi - lo); } return q; })), tris, .1);
  const body = i => g.uv[i * 2] > .3, n = g.pos.length / 3; // only front and back are wrapped; done after welding so the seam at the front can be split
  for (let i = 0; i < n; i++) if (body(i)) g.uv[i * 2] = .5 + Math.atan2(-g.pos[i * 3], at.Spine1.z - g.pos[i * 3 + 2]) / (Math.PI * 2) + 10;
  const extra = new Map(), src = []; // vertices left of the seam, repeated one turn further on
  for (let t = 0; t < g.idx.length; t += 3) { const c = [0, 1, 2].map(k => g.idx[t + k]), u = c.map(i => g.uv[i * 2]); if (u.every(x => x > 5) && Math.max(...u) - Math.min(...u) > .5) c.forEach((i, k) => { if (u[k] < 10.5) { if (!extra.has(i)) { extra.set(i, n + src.length); src.push(i); } g.idx[t + k] = extra.get(i); } }); }
  for (const [k, s] of [['pos', 3], ['nor', 3], ['uv', 2], ['ji', 4], ['jw', 4]]) { const r = new Float32Array((n + src.length) * s); r.set(g[k]); src.forEach((i, j) => { for (let c = 0; c < s; c++) r[(n + j) * s + c] = g[k][i * s + c]; if (k === 'uv') r[(n + j) * s]++; }); g[k] = r; }
  for (let i = 0; i < g.uv.length; i += 2) if (g.uv[i] > 5) g.uv[i] -= 10; return g;
}

// ---- skin: head, neck and the arms below the sleeves
const strongest = (g, i) => { let b = 0; for (let c = 1; c < 4; c++) if (g.jw[i * 4 + c] > g.jw[i * 4 + b]) b = c; return bone[g.ji[i * 4 + b]]; };
const v = new THREE.Vector3(), d = new THREE.Vector3(), along = (g, i, a, b) => { d.subVectors(at[b], at[a]); return v.fromArray(g.pos, i * 3).sub(at[a]).dot(d) / d.lengthSq(); };
const [body] = part('Fitted body');
const bare = i => { const b = strongest(body, i); if (/^(Head|Neck)$/.test(b) || /Hand|ForeArm/.test(b)) return true; const s = /^(Left|Right)Arm$/.exec(b); if (s) return along(body, i, b, s[1] + 'ForeArm') > .3; if (/Spine|Shoulder/.test(b)) return body.pos[i * 3 + 1] > at.Neck.y - .19 && Math.abs(body.pos[i * 3]) < .15; return false; };
keepTris(body, (a, b, c) => bare(a) && bare(b) && bare(c));
// The skin goes on well below every neckline, or you could look down a loose collar into an empty shirt. What the cloth covers is drawn in a little, to stay under it.
for (let i = 0; i < body.pos.length / 3; i++) if (/Spine|Shoulder/.test(strongest(body, i))) {
  const k = Math.max(THREE.MathUtils.smoothstep(at.Neck.y - .05 - body.pos[i * 3 + 1], 0, .06), THREE.MathUtils.smoothstep(Math.abs(body.pos[i * 3]), .085, .125)) * .012; for (let c = 0; c < 3; c++) body.pos[i * 3 + c] -= body.nor[i * 3 + c] * k;
}
// ---- tops
const tops = (opts.find(o => o.startsWith('tops='))?.slice(5) || 'tee').split(','), ward = opts.find(o => o.startsWith('wardrobe='))?.slice(9), wear = {};
const copy = g => ({ ...g, ...Object.fromEntries(['pos', 'nor', 'uv', 'ji', 'jw', 'idx'].map(k => [k, g[k].slice()])) }), only = (list, ...names) => list.filter(g => names.includes(g.mat.name)).map(copy);
const tee = part('Tour tee'), sleeve = n => /Arm|Hand/.test(n);
/** Lets a loose garment follow what's under it: never closer than `gap`, and only `loose` of the billow. Sleeves stay as they are. */
function follow(list, under, gap, loose) {
  const C = .03, cell = new Map(), id = (x, y, z) => (x + 99) * 40000 + (y + 99) * 200 + z + 99, f = x => Math.floor(x / C), n = new THREE.Vector3(), u = new THREE.Vector3();
  for (const g of under) for (let i = 0; i < g.pos.length; i += 3) { const k = id(f(g.pos[i]), f(g.pos[i + 1]), f(g.pos[i + 2])); if (!cell.has(k)) cell.set(k, []); cell.get(k).push([g, i]); }
  // The pieces move as one garment, so the seams between them stay shut.
  const start = []; let N = 0; for (const g of list) { start.push(N); N += g.pos.length / 3; }
  const same = new Int32Array(N), at_ = new Map(), P = new Float32Array(N * 3); list.forEach((g, q) => P.set(g.pos, start[q] * 3));
  for (let i = 0; i < N; i++) { const k = [0, 1, 2].map(c => Math.round(P[i * 3 + c] * 2e3)).join(); if (!at_.has(k)) at_.set(k, i); same[i] = at_.get(k); }
  let D = new Float32Array(N * 3);
  list.forEach((g, q) => { for (let j = 0; j < g.pos.length / 3; j++) {
    const i = start[q] + j; if (same[i] !== i) continue; let arm = 0; for (let c = 0; c < 4; c++) if (sleeve(bone[g.ji[j * 4 + c]])) arm += g.jw[j * 4 + c];
    v.fromArray(P, i * 3); let best = .01, B = null; const R = 3; for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) for (const e of cell.get(id(f(v.x) + x, f(v.y) + y, f(v.z) + z)) || []) { const q = (e[0].pos[e[1]] - v.x) ** 2 + (e[0].pos[e[1] + 1] - v.y) ** 2 + (e[0].pos[e[1] + 2] - v.z) ** 2; if (q < best) { best = q; B = e; } }
    if (!B) continue; n.fromArray(B[0].nor, B[1]); u.fromArray(B[0].pos, B[1]); const h = v.sub(u).dot(n), t = h < gap ? gap : gap + (h - gap) * loose; n.multiplyScalar((t - h) * Math.max(0, 1 - arm * 1.2)).toArray(D, i * 3);
  } });
  for (let k = 0; k < 6; k++) { const E = D.slice(), W = new Float32Array(N).fill(1); list.forEach((g, q) => { for (let t = 0; t < g.idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const i = same[start[q] + g.idx[t + a]], j = same[start[q] + g.idx[t + b]]; for (let c = 0; c < 3; c++) { E[i * 3 + c] += D[j * 3 + c]; E[j * 3 + c] += D[i * 3 + c]; } W[i]++; W[j]++; } }); for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) E[i * 3 + c] /= W[i]; D = E; }
  // the neckband isn't sewn on but lies over the edge of the body, so it goes where the cloth under it goes
  const b = list.findIndex(g => g.mat.name === 'body');
  list.forEach((g, q) => { for (let j = 0; j < g.pos.length / 3; j++) {
    const i = start[q] + j; let from = [[same[i], 1]];
    if (g.mat.name === 'neck') { from = []; for (let e = start[b]; e < start[b] + list[b].pos.length / 3; e++) { const r = (P[e * 3] - P[i * 3]) ** 2 + (P[e * 3 + 1] - P[i * 3 + 1]) ** 2 + (P[e * 3 + 2] - P[i * 3 + 2]) ** 2; from.push([same[e], 1 / (r + 1e-5) ** 2]); } }
    let w = 0; for (const e of from) w += e[1]; for (const [e, k] of from) for (let c = 0; c < 3; c++) g.pos[j * 3 + c] += D[e * 3 + c] * k / w;
    if (g.mat.name === 'neck') for (let c = 0; c < 3; c++) g.pos[j * 3 + c] += g.nor[j * 3 + c] * .004; // a little plumper, to cover that edge
  } });
  return list;
}
/** Keeps the top of the jeans inside whatever hangs over it. */
function tuck(under, over, gap) {
  const A = 40, B = .012, c = at.Hips, low = new Map(), key = (x, y, z) => [Math.round(y / B), Math.floor((Math.atan2(x, z - c.z) / Math.PI / 2 + .5) * A) % A], rad = (x, z) => Math.hypot(x, z - c.z);
  for (const g of over) for (let i = 0; i < g.pos.length; i += 3) { const [y, a] = key(g.pos[i], g.pos[i + 1], g.pos[i + 2]), k = y * 100 + a, r = rad(g.pos[i], g.pos[i + 2]); if (!(low.get(k) <= r)) low.set(k, r); }
  for (const g of under) for (let i = 0; i < g.pos.length; i += 3) {
    const x = g.pos[i], z = g.pos[i + 2], r = rad(x, z), [y, a] = key(x, g.pos[i + 1], z); let m = 9; for (const dy of [-1, 0, 1]) for (const da of [A - 1, 0, 1]) m = Math.min(m, low.get((y + dy) * 100 + (a + da) % A) ?? 9);
    if (r > m - gap) { const f = Math.max(.3, (m - gap) / r); g.pos[i] = x * f; g.pos[i + 2] = c.z + (z - c.z) * f; }
  }
  return under;
}
/** A shirt collar folded down over the neckline, with points at the front. */
function collar(ring, cloth) {
  const N = few(56, 28), ROWS = 4, c = at.Neck, top = [], g = { mat: ring.mat, pos: [], nor: [], uv: [], ji: [], jw: [], idx: [] }, p = new THREE.Vector3(), q = new THREE.Vector3();
  const cz = (() => { let a = 9, b = -9; for (let i = 2; i < ring.pos.length; i += 3) { a = Math.min(a, ring.pos[i]); b = Math.max(b, ring.pos[i]); } return (a + b) / 2; })();
  for (let i = 0; i < ring.pos.length; i += 3) { const k = Math.floor((Math.atan2(ring.pos[i], ring.pos[i + 2] - cz) / Math.PI / 2 + 1) % 1 * 24); if (!top[k] || ring.pos[i + 1] > top[k][1]) top[k] = [Math.hypot(ring.pos[i], ring.pos[i + 2] - cz), ring.pos[i + 1]]; }
  const rim = t => { const u = t * 24 - .5, a = (Math.floor(u) + 24) % 24, f = u - Math.floor(u), A = top[a], B = top[(a + 1) % 24]; return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]; };
  const near = (x, y, z) => { let b = 9, k = 0; for (let i = 0; i < cloth.pos.length; i += 3) { const e = (cloth.pos[i] - x) ** 2 + (cloth.pos[i + 1] - y) ** 2 + (cloth.pos[i + 2] - z) ** 2; if (e < b) { b = e; k = i; } } return k; };
  for (let j = 0; j <= N; j++) {
    const t = .012 + .976 * j / N, th = t * Math.PI * 2, [R0, Y0] = rim(t), f = Math.min(t, 1 - t), point = Math.max(0, 1 - f / .13); // 1 at the front edges
    for (let r = 0; r <= ROWS; r++) {
      const w = r / ROWS, out_ = R0 - .004 + w * (.034 + .012 * point), y = Y0 + .012 * Math.sin(Math.min(1, w * 2.2) * Math.PI) + .004 - w * (.018 + .05 * point); p.set(Math.sin(th) * out_, y, Math.cos(th) * out_ + cz); const k = near(p.x, p.y, p.z);
      g.pos.push(p.x, p.y, p.z); g.nor.push(0, 1, 0); g.uv.push(j / N * 5, w * .6); const e = k / 3 * 4; for (let c = 0; c < 4; c++) { g.ji.push(cloth.ji[e + c]); g.jw.push(cloth.jw[e + c]); }
      if (j < N && r < ROWS) { const a = j * (ROWS + 1) + r, b = a + ROWS + 1; g.idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
  }
  // lift it clear of the shirt: each point needs to go up and out by so much, evened out along the collar so it stays a smooth fold
  const W = ROWS + 1, C = (N + 1) * W; let need = new Float32Array(C); const dir = i => { const t = .012 + .976 * Math.floor(i / W) / N; return q.set(Math.sin(t * Math.PI * 2) * .6, .8, Math.cos(t * Math.PI * 2) * .6); };
  for (let i = 0; i < C; i++) {
    const r = i % W; if (!r) continue; dir(i); const least = .006 + .003 * r / ROWS;
    for (let e = 0; e < cloth.pos.length; e += 3) { d.fromArray(cloth.pos, e); v.fromArray(g.pos, i * 3).sub(d); const h = v.dot(q); if (h < least && h > -.05 && v.addScaledVector(q, -h).lengthSq() < .009 ** 2) need[i] = Math.max(need[i], least - h); }
  }
  for (let k = 0; k < 3; k++) { const E = need.slice(), o = (j, r) => need[Math.max(0, Math.min(N, j)) * W + r]; for (let j = 0; j <= N; j++) for (let r = 1; r < W; r++) E[j * W + r] = Math.max(k ? 0 : need[j * W + r], (o(j - 1, r) + o(j, r) * 2 + o(j + 1, r)) / 4); need = k ? E : E.map((x, i) => Math.max(x, o(Math.floor(i / W) - 1, i % W), o(Math.floor(i / W) + 1, i % W))); }
  for (let i = 0; i < C; i++) { dir(i).multiplyScalar(need[i]); for (let c = 0; c < 3; c++) g.pos[i * 3 + c] += q.getComponent(c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); geo.setIndex(g.idx); geo.computeVertexNormals();
  for (const k of ['pos', 'uv', 'ji', 'jw']) g[k] = Float32Array.from(g[k]); g.nor = Float32Array.from(geo.attributes.normal.array); g.idx = Uint32Array.from(g.idx); return g;
}
let knit = null;
const scaleUV = (list, k) => { for (const g of list) for (let i = 0; i < g.uv.length; i++) g.uv[i] *= k; return list; };
if (tops.some(t => t !== 'tee')) {
  const jeans = part('Cargo jeans'), names = J.skins[0].joints.map(i => J.nodes[i].name).join();
  const fetch_ = (f, mesh) => { open(join(ward, f)); if (J.skins[0].joints.map(i => J.nodes[i].name).join() !== names) throw Error(f + ' has another skeleton'); const l = part(mesh); open(src); return l; };
  // a sweater and a buttoned flannel are the same shape in different cloth, plus a collar
  const k = follow(fetch_('knit.glb', 'Slouch knit'), [...only(tee, 'front', 'back'), ...jeans], .014, .6); knit = k;
  wear.knit = shirt(only(k, 'body', 'neck', 'welt'), few(7000, 1300), { neck: [.1, .98] }); wear.knitSleeves = simplify(join_(scaleUV(only(k, 'sleeves', 'cuffs'), 1 / .09)), few(3000, 600), .1);
  if (tops.includes('flannel')) wear.collar = collar(only(k, 'neck')[0], only(k, 'body')[0]);
}
if (tops.includes('tee')) wear.tee = shirt(tee);
// Long sleeves hide the arms, so bare arms are a mesh of their own; the skin keeps the head, the hands and a bit of wrist.
const armOnly = i => { const s = /^(Left|Right)(Arm|ForeArm)$/.exec(strongest(body, i)); return !!s && (s[2] === 'Arm' || along(body, i, s[1] + 'ForeArm', s[1] + 'Hand') < .78); };
if (tops.includes('tee')) wear.arms = simplify(keepTris(copy(body), (a, b, c) => armOnly(a) && armOnly(b) && armOnly(c)), few(2500, 700), .35, true);
keepTris(body, (a, b, c) => !(armOnly(a) && armOnly(b) && armOnly(c)));
const parts = {
  skin: simplify(body, few(13000, 5000), .35, true),
  eyes: simplify(join_([...part('Right eye'), ...part('Left eye')]), few(1500, 300)),
  hair: lite ? islands(part('Baked hair cards')[0], 3) : compact(part('Baked hair cards')[0]),
  lashes: join_([islands(vertexColor(part('Individual brow hairs')[0]), few(2, 5)), islands(vertexColor(part('Articulated lashes')[0]), few(2, 9))]),
  jeans: simplify(join_(tuck(part('Cargo jeans'), [...(tops.includes('tee') ? only(tee, 'front', 'back') : []), ...(knit ? only(knit, 'body', 'welt') : [])], few(.006, .012))), few(7000, 1500), .1),
  shoes: simplify(join_(part('Canvas high-tops').map(g => vertexColor(g))), few(9000, 1600), .1),
  ...wear,
};
for (const g of [parts.jeans]) for (let i = 0; i < g.uv.length; i += 2) { const k = i / 2 * 3; g.uv[i] = (Math.atan2(g.pos[k] - Math.sign(g.pos[k]) * .09, g.pos[k + 2]) / Math.PI) * .5; g.uv[i + 1] = g.pos[k + 1]; }

// ---- scalp=#rrggbb: colour the skin under short hair, so gaps between the strands don't look bald
if (onlyHair) for (const k of Object.keys(parts)) if (k !== 'hair') delete parts[k];
if (onlyHair) { // the export's own hair colour sits in the vertices: keep just its light and dark, averaging a half
  const g = parts.hair, n = g.pos.length / 3, l = new Float32Array(n); let sum = 0; for (let i = 0; i < n; i++) { const [r, y, b] = [0, 1, 2].map(k => g.col[i * g.colN + k]); sum += l[i] = .2126 * r + .7152 * y + .0722 * b; }
  g.col = new Float32Array(n * 3); g.colN = 3; for (let i = 0; i < n; i++) g.col.fill(Math.min(1, l[i] / (sum / n) * .5), i * 3, i * 3 + 3);
}
if (opts.includes('hair=none')) delete parts.hair;
const scalp = opts.find(o => o.startsWith('scalp='))?.slice(6);
if (scalp) {
  const g = parts.skin, h = parts.hair, C = .009, cell = new Map(), key = (x, y, z) => `${Math.floor(x / C)},${Math.floor(y / C)},${Math.floor(z / C)}`, tint = new THREE.Color(scalp), under = [tint.r / .62, tint.g / .4, tint.b / .3]; // relative to the skin
  for (let i = 0; i < h.pos.length; i += 3) { const k = key(h.pos[i], h.pos[i + 1], h.pos[i + 2]); cell.set(k, (cell.get(k) || 0) + 1); }
  g.colN = 3; g.col = new Float32Array(g.pos.length).fill(1);
  for (let i = 0; i < g.pos.length; i += 3) { if (g.pos[i + 1] < at.Head.y + (g.pos[i + 2] > at.Head.z + .035 ? .085 : .02)) continue; /* not on the face */ let n = 0; for (const x of [-C, 0, C]) for (const y of [-C, 0, C]) for (const z of [-C, 0, C]) n += cell.get(key(g.pos[i] + x, g.pos[i + 1] + y, g.pos[i + 2] + z)) || 0; const k = THREE.MathUtils.smoothstep(n, 2, few(14, 7)) * .85; for (let c = 0; c < 3; c++) g.col[i + c] = 1 + (Math.min(1, under[c]) - 1) * k; }
}

// ---- body shape: swell the torso and limbs about their bones, the head about its joint, then scale everything
{
  const child = { Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Hips: 'Spine' }; for (const s of ['Left', 'Right']) Object.assign(child, { [s + 'Arm']: s + 'ForeArm', [s + 'ForeArm']: s + 'Hand', [s + 'UpLeg']: s + 'Leg', [s + 'Leg']: s + 'Foot' });
  const how = bone.map(b => child[b] ? [at[b], at[child[b]].clone().sub(at[b]), (GIRTH - 1) * (/ForeArm|Leg$/.test(b) && !/UpLeg/.test(b) ? .5 : 1)] : null), H = bone.indexOf('Head'), q = new THREE.Vector3(), sum = new THREE.Vector3();
  for (const g of Object.values(parts)) for (let i = 0; i < g.pos.length / 3; i++) {
    v.fromArray(g.pos, i * 3); sum.set(0, 0, 0); let w = 0; for (let c = 0; c < 4; c++) w += g.jw[i * 4 + c];
    for (let c = 0; c < 4; c++) { const b = g.ji[i * 4 + c], k = g.jw[i * 4 + c] / (w || 1), h = how[b]; if (!k) continue; if (b === H) sum.addScaledVector(q.subVectors(v, at.Head), k * (HEAD - 1)); else if (h) { q.subVectors(v, h[0]); q.addScaledVector(h[1], -q.dot(h[1]) / h[1].lengthSq()); sum.addScaledVector(q, k * h[2]); } }
    v.add(sum).multiplyScalar(S_).toArray(g.pos, i * 3);
  }
  for (const m of new Set(world)) if (m) for (const e of [12, 13, 14]) m.elements[e] *= S_;
}

// ---- write, quantised
const chunks = [], G = { asset: { version: '2.0', generator: 'go_kart shrink-character', copyright: J.asset.copyright }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [0] }], nodes: [], meshes: [], skins: [], accessors: [], bufferViews: [], materials: [], textures: [], images: [], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }] };
let size = 0; const view = (data, extra = {}) => { const b = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = (4 - b.length % 4) % 4; G.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.length, ...extra }); chunks.push(b, Buffer.alloc(pad)); size += b.length + pad; return G.bufferViews.length - 1; };
const acc = (data, type, componentType, count, extra = {}, vx) => { G.accessors.push({ bufferView: view(data, vx), componentType, count, type, ...extra }); return G.accessors.length - 1; };
const tmp = mkdtempSync(join(tmpdir(), 'kid-'));
const image = (idx, vf, ext, args = []) => { const im = J.images[J.textures[idx].source], bv = J.bufferViews[im.bufferView], a = join(tmp, 'in.png'), o = join(tmp, 'out.' + ext); const png = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); writeFileSync(a, png.subarray(0, png.lastIndexOf('IEND') + 8)); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', a, '-frames:v', '1', '-vf', vf, ...args, o]); const data = readFileSync(o); G.images.push({ mimeType: ext === 'jpg' ? 'image/jpeg' : 'image/png', bufferView: view(new Uint8Array(data)) }); G.textures.push({ source: G.images.length - 1, sampler: 0 }); console.log('  texture', ext, (data.length / 1024 | 0) + ' KB'); return { index: G.textures.length - 1 }; };
/** A small skin texture for the light models: only what lies on the skin is averaged, then spread into the gaps between the patches, whose dark background would show as specks along the seams. */
const smallSkin = (idx, w, h) => {
  const F = 4, W = w * F, H = h * F, im = J.images[J.textures[idx].source], bv = J.bufferViews[im.bufferView], png = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength), a = join(tmp, 's.png'), raw = join(tmp, 's.raw'), o = join(tmp, 's.jpg'); writeFileSync(a, png.subarray(0, png.lastIndexOf('IEND') + 8));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', a, '-frames:v', '1', '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', raw]); const src = readFileSync(raw), on = new Uint8Array(W * H), [g] = part_('Fitted body');
  for (let t = 0; t < g.idx.length; t += 3) {
    const [A, B, C] = [0, 1, 2].map(k => [g.uv[g.idx[t + k] * 2] * W - .5, g.uv[g.idx[t + k] * 2 + 1] * H - .5]), area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (!area) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); y <= Math.min(H - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))); x <= Math.min(W - 1, Math.max(A[0], B[0], C[0])); x++) {
      const e = (P, Q) => ((Q[0] - P[0]) * (y - P[1]) - (x - P[0]) * (Q[1] - P[1])) / area; if (e(A, B) >= 0 && e(B, C) >= 0 && e(C, A) >= 0) on[y * W + x] = 1;
    }
  }
  let sum = new Float32Array(w * h * 4); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!(on[i] && on[i - 1] && on[i + 1] && on[i - W] && on[i + W])) continue; const q = ((y / F | 0) * w + (x / F | 0)) * 4; for (let c = 0; c < 3; c++) sum[q + c] += src[i * 3 + c]; sum[q + 3]++; } // a patch's outermost pixels are already mixed with the background
  for (let q = 0; q < sum.length; q += 4) if (sum[q + 3]) { for (let c = 0; c < 3; c++) sum[q + c] /= sum[q + 3]; sum[q + 3] = 1; }
  for (let left = true; left;) { left = false; const n = sum.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y * w + x) * 4; if (sum[q + 3]) continue; let k = 0; const c = [0, 0, 0]; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const r = (Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))) * 4; if (sum[r + 3]) { k++; for (let j = 0; j < 3; j++) c[j] += sum[r + j]; } } if (k) { for (let j = 0; j < 3; j++) n[q + j] = c[j] / k; n[q + 3] = 1; } else left = true; } sum = n; }
  const d = new Uint8Array(w * h * 3); for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) d[i * 3 + c] = Math.round(sum[i * 4 + c]); writeFileSync(raw, d);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', raw, '-frames:v', '1', ...jpg, o]); G.images.push({ mimeType: 'image/jpeg', bufferView: view(new Uint8Array(readFileSync(o))) }); G.textures.push({ source: G.images.length - 1, sampler: 0 }); return { index: G.textures.length - 1 };
};
/** The hair texture in grey, with its average brightness noted so the game can dye it any colour. */
let grey = 0;
const greyHair = idx => {
  const im = J.images[J.textures[idx].source], bv = J.bufferViews[im.bufferView], N = 512, png = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength), a = join(tmp, 'h.png'), raw = join(tmp, 'h.raw'), o = join(tmp, 'o.png'); writeFileSync(a, png.subarray(0, png.lastIndexOf('IEND') + 8));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', a, '-frames:v', '1', '-vf', `scale=${N}:${N}`, '-f', 'rawvideo', '-pix_fmt', 'rgba', raw]); const d = readFileSync(raw), c = new THREE.Color(); let sum = 0, n = 0;
  const lum = new Float32Array(N * N); for (let i = 0; i < N * N; i++) { c.setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, THREE.SRGBColorSpace); lum[i] = .2126 * c.r + .7152 * c.g + .0722 * c.b; }
  const h = parts.hair, w = t => Math.min(N - 1, Math.floor((t - Math.floor(t)) * N)); // average only what the strands use
  for (let t = 0; t < h.idx.length; t += 3) for (const [a, b, c] of [[.34, .33, .33], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]]) { const [i, j, k] = [0, 1, 2].map(q => h.idx[t + q] * 2), p = w(h.uv[i + 1] * a + h.uv[j + 1] * b + h.uv[k + 1] * c) * N + w(h.uv[i] * a + h.uv[j] * b + h.uv[k] * c); if (d[p * 4 + 3] > 60) { sum += lum[p]; n++; } }
  grey = .3; const k = grey / (sum / n); for (let i = 0; i < N * N; i++) { const v = Math.min(1, lum[i] * k), q = Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = q; }
  writeFileSync(raw, d); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${N}x${N}`, '-i', raw, '-frames:v', '1', o]); G.images.push({ mimeType: 'image/png', bufferView: view(new Uint8Array(readFileSync(o))) }); G.textures.push({ source: G.images.length - 1, sampler: 0 }); return { index: G.textures.length - 1 };
};
const jpg = ['-q:v', '3', '-pix_fmt', 'yuvj444p'], M = J.materials, find = n => M.find(m => m.name === n), base = m => m.pbrMetallicRoughness.baseColorTexture.index;
const mats = {
  ...(parts.skin && { skin: { pbrMetallicRoughness: { baseColorTexture: lite ? smallSkin(base(find('Character surface')), 512, 256) : image(base(find('Character surface')), 'scale=2048:1024', 'jpg', jpg), metallicFactor: 0, roughnessFactor: .62 }, normalTexture: lite ? smallSkin(find('Character surface').normalTexture.index, 256, 128) : image(find('Character surface').normalTexture.index, 'scale=1024:512', 'jpg', jpg) } }),
  ...(parts.eyes && { eyes: { pbrMetallicRoughness: { baseColorTexture: image(base(find('Cornea and iris')), 'scale=256:256', 'jpg', jpg), metallicFactor: 0, roughnessFactor: .2 } } }),
  ...(parts.hair && { hair: { pbrMetallicRoughness: { baseColorTexture: onlyHair ? greyHair(base(find('Fitted cards'))) : image(base(find('Fitted cards')), few('scale=512:512', 'scale=256:256'), 'png'), metallicFactor: 0, roughnessFactor: .7 }, alphaMode: 'MASK', alphaCutoff: .24, doubleSided: true } }),
  lashes: { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .8 }, doubleSided: true }, jeans: { pbrMetallicRoughness: { metallicFactor: 0 }, doubleSided: true }, shoes: { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .75 }, doubleSided: true }, ...Object.fromEntries(['tee', 'knit', 'knitSleeves', 'collar'].map(k => [k, { pbrMetallicRoughness: { metallicFactor: 0 }, doubleSided: true }])),
};
rmSync(tmp, { recursive: true });
// skeleton first; a skinned mesh ignores its own node transform, so quantised positions are undone in the bind matrices
const idOf = new Map(), addBone = i => { const n = J.nodes[i], k = G.nodes.length, o = { name: n.name.replace(/^mixamorig:?/, '') }; G.nodes.push(o); idOf.set(i, k); if (n.translation) o.translation = n.translation.map(x => x * S_); if (n.rotation) o.rotation = n.rotation; const c = (n.children || []).filter(x => joints.includes(x)).map(addBone); if (c.length) o.children = c; return k; };
G.nodes.push({ name: 'Kid', children: [], extras: { size: S_, girth: GIRTH, head: HEAD, unit: 2, ...(onlyHair && { grey: grey * .5 }) } }); G.nodes[0].children.push(addBone(joints[0]));
const R = 2, scale = M4().makeScale(R, R, R), ib = new Float32Array(joints.length * 16); joints.forEach((q, i) => world[q].clone().invert().multiply(scale).toArray(ib, i * 16));
G.skins.push({ joints: joints.map(i => idOf.get(i)), inverseBindMatrices: acc(ib, 'MAT4', 5126, joints.length) });
let total = 0;
for (const [name, g] of Object.entries(parts)) {
  const n = g.pos.length / 3, p = new Int16Array(n * 4), nn = new Int8Array(n * 4), ji = new Uint8Array(n * 4), jw = new Uint8Array(n * 4), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) { const q = p[i * 4 + c] = Math.round(g.pos[i * 3 + c] / R * 32767); lo[c] = Math.min(lo[c], q); hi[c] = Math.max(hi[c], q); nn[i * 4 + c] = Math.round(Math.max(-1, Math.min(1, g.nor[i * 3 + c])) * 127); }
    let s = 0, top = 0; const w = [0, 1, 2, 3].map(c => g.jw[i * 4 + c]), t = w.reduce((a, b) => a + b) || 1; w.forEach((x, c) => { jw[i * 4 + c] = Math.round(x / t * 255); s += jw[i * 4 + c]; if (w[c] > w[top]) top = c; ji[i * 4 + c] = jw[i * 4 + c] ? g.ji[i * 4 + c] : 0; }); jw[i * 4 + top] += 255 - s;
  }
  const v4 = { byteStride: 4 }, A = { POSITION: acc(p, 'VEC3', 5122, n, { normalized: true, min: lo, max: hi }, { byteStride: 8 }), NORMAL: acc(nn, 'VEC3', 5120, n, { normalized: true }, v4), TEXCOORD_0: acc(g.uv, 'VEC2', 5126, n), JOINTS_0: acc(ji, 'VEC4', 5121, n), WEIGHTS_0: acc(jw, 'VEC4', 5121, n, { normalized: true }) };
  if (g.col) { const c = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) c[i * 4 + q] = Math.round(Math.max(0, Math.min(1, g.col[i * g.colN + q])) * 255); A.COLOR_0 = acc(c, 'VEC4', 5121, n, { normalized: true }); }
  const I = n < 65536 ? Uint16Array.from(g.idx) : g.idx; if (name !== 'arms') G.materials.push({ name, ...mats[name] });
  G.meshes.push({ name, primitives: [{ attributes: A, indices: acc(I, 'SCALAR', n < 65536 ? 5123 : 5125, I.length), material: name === 'arms' ? G.materials.findIndex(m => m.name === 'skin') : G.materials.length - 1 }] }); G.nodes[0].children.push(G.nodes.length); G.nodes.push({ name, mesh: G.meshes.length - 1, skin: 0 });
  total += I.length / 3; console.log(name.padEnd(7), I.length / 3, 'triangles', n, 'vertices');
}
G.buffers = [{ byteLength: size }]; let js = Buffer.from(JSON.stringify(G)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
const head = Buffer.alloc(20); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + size, 8); head.writeUInt32LE(js.length, 12); head.write('JSON', 16); const bh = Buffer.alloc(8); bh.writeUInt32LE(size, 0); bh.write('BIN\0', 4);
writeFileSync(out, Buffer.concat([head, js, bh, ...chunks])); console.log('total', total, 'triangles,', ((28 + js.length + size) / 1048576).toFixed(2), 'MB');

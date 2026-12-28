// Takes the facial expressions and the teeth out of a Humanoit "Game-ready GLB" (with its face shapes) for js/expressions.js:
//   node tools/faces.mjs <export.glb> <out.bin> <folder with node_modules/meshoptimizer>
// Everybody has the same head, so one export serves them all. Written: the length of a JSON header, the header, then plain arrays; lengths in metres from the head's joint.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [src, out, deps] = process.argv.slice(2), { MeshoptSimplifier: S } = await import(pathToFileURL(createRequire(resolve(deps, 'x.js')).resolve('meshoptimizer')).href); await S.ready;
const buf = readFileSync(src), jl = buf.readUInt32LE(12), J = JSON.parse(buf.subarray(20, 20 + jl)), bin = buf.subarray(28 + jl);
const GET = { 5120: ['getInt8', 1, 127], 5121: ['getUint8', 1, 255], 5122: ['getInt16', 2, 32767], 5123: ['getUint16', 2, 65535], 5125: ['getUint32', 4, 1], 5126: ['getFloat32', 4, 1] }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, dv = new DataView(bin.buffer, bin.byteOffset);
const plain = (view, off, type, count, n, norm) => { const v = J.bufferViews[view], [g, w, k] = GET[type], o = (v.byteOffset || 0) + (off || 0), s = v.byteStride || n * w, r = new Float64Array(count * n); for (let e = 0; e < count; e++) for (let c = 0; c < n; c++) r[e * n + c] = dv[g](o + e * s + c * w, true) / (norm ? k : 1); return r; };
function read(i) { const a = J.accessors[i], n = SIZE[a.type], r = a.bufferView != null ? plain(a.bufferView, a.byteOffset, a.componentType, a.count, n, a.normalized) : new Float64Array(a.count * n), s = a.sparse; if (s) { const at = plain(s.indices.bufferView, s.indices.byteOffset, s.indices.componentType, s.count, 1), v = plain(s.values.bufferView, s.values.byteOffset, a.componentType, s.count, n, a.normalized); at.forEach((q, e) => { for (let c = 0; c < n; c++) r[q * n + c] = v[e * n + c]; }); } return r; }

// one shape of ours: the shapes of the export it adds up
const both = n => [n + 'Left', n + 'Right'], SHAPES = {
  blinkL: ['eyeBlinkLeft'], blinkR: ['eyeBlinkRight'], squint: both('eyeSquint'), wide: both('eyeWide'), down: both('eyeLookDown'), up: both('eyeLookUp'), left: ['eyeLookOutLeft', 'eyeLookInRight'], right: ['eyeLookInLeft', 'eyeLookOutRight'],
  browDown: both('browDown'), browIn: ['browInnerUp'], browL: ['browOuterUpLeft'], browR: ['browOuterUpRight'], cheeks: both('cheekSquint'), sneer: both('noseSneer'),
  jaw: ['jawOpen'], smileL: ['mouthSmileLeft'], smileR: ['mouthSmileRight'], sad: both('mouthFrown'), press: both('mouthPress'), stretch: both('mouthStretch'), upper: both('mouthUpperUp'), lower: both('mouthLowerDown'), funnel: ['mouthFunnel'], pucker: ['mouthPucker'], puff: ['cheekPuff'],
};
// where the head's joint is in the pose the vertices are in
const skin0 = J.skins[0], h = skin0.joints.findIndex(i => /(^|:)Head$/.test(J.nodes[i].name.replace(/^mixamorig/, ''))), ib = read(skin0.inverseBindMatrices).slice(h * 16, h * 16 + 16), joint = [0, 1, 2].map(r => -(ib[r * 4] * ib[12] + ib[r * 4 + 1] * ib[13] + ib[r * 4 + 2] * ib[14]) / (ib[0] ** 2 + ib[1] ** 2 + ib[2] ** 2));
console.log('head joint', joint.map(v => v.toFixed(4)).join(' '));

const chunks = [], H = { shapes: Object.keys(SHAPES), parts: {} }; let size = 0;
const put = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = size; chunks.push(b); size += b.length; const pad = -size & 3; if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; } return [at, a.length]; };
const part = name => { const x = J.nodes.find(n => n.name === name && n.mesh != null), m = J.meshes[x.mesh], p = m.primitives[0], names = m.extras?.targetNames || x.extras.targetNames, pos = read(p.attributes.POSITION); for (let i = 0; i < pos.length; i++) pos[i] -= joint[i % 3];
  return { pos, nor: read(p.attributes.NORMAL), uv: read(p.attributes.TEXCOORD_0), col: p.attributes.COLOR_0 != null ? read(p.attributes.COLOR_0) : null, colN: p.attributes.COLOR_0 != null ? SIZE[J.accessors[p.attributes.COLOR_0].type] : 0, idx: Uint32Array.from(read(p.indices)), mat: J.materials[p.material], shape: (k, what = 'POSITION') => { const r = new Float64Array(pos.length); for (const n of SHAPES[k]) if (p.targets[names.indexOf(n)][what] != null) read(p.targets[names.indexOf(n)][what]).forEach((v, i) => { r[i] += v; }); return r; } }; };
/** Keeps the vertices some shape moves (of hairs, every third: there are plenty), and for every shape only those it moves: [index of each, its shift in hundredths of a millimetre, for the skin how its normal turns, in 60ths]. */
const T_ = key => key === 'skin';
function save(key, list, extra) {
  const pos = [], uv = [], moves = Object.fromEntries(H.shapes.map(k => [k, [[], [], []]])); let base = 0;
  for (const g of list) {
    const D = Object.fromEntries(H.shapes.map(k => [k, g.shape(k)])), T = key === 'skin' && Object.fromEntries(H.shapes.map(k => [k, g.shape(k, 'NORMAL')])), n = g.pos.length / 3, to = new Int32Array(n).fill(-1);
    for (let i = 0; i < n; i++) { if (!extra && g.pos[i * 3 + 1] < -.13 || (key === 'lashes' && i % 3)) continue; if (!extra && !H.shapes.some(k => Math.hypot(D[k][i * 3], D[k][i * 3 + 1], D[k][i * 3 + 2]) > 5e-5)) continue; to[i] = base++; pos.push(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]); uv.push(g.uv[i * 2], g.uv[i * 2 + 1]); }
    for (const k of H.shapes) for (let i = 0; i < n; i++) if (to[i] >= 0) { const d = [0, 1, 2].map(c => Math.round(D[k][i * 3 + c] * 1e5)); if (d.some(v => Math.abs(v) > 2)) { moves[k][0].push(to[i]); moves[k][1].push(...d); if (T) for (let c = 0; c < 3; c++) moves[k][2].push(Math.max(-127, Math.min(127, Math.round(T[k][i * 3 + c] * 60)))); } }
  }
  H.parts[key] = { pos: put(Float32Array.from(pos)), uv: put(Float32Array.from(uv)), moves: Object.fromEntries(H.shapes.filter(k => moves[k][0].length).map(k => [k, [put(Uint16Array.from(moves[k][0])), put(Int16Array.from(moves[k][1])), ...(T_(key) ? [put(Int8Array.from(moves[k][2]))] : [])]])), ...extra };
  console.log(key, base, 'vertices', Object.keys(H.parts[key].moves).length, 'shapes'); if (base > 65535) throw Error('too many vertices');
}
save('skin', [part('Fitted body')]); save('eyes', [part('Left eye'), part('Right eye')]); save('lashes', [part('Individual brow hairs'), part('Articulated lashes')]);
{ // teeth and gums: far fewer triangles, the colour on the vertices
  const t = part('Teeth'), n = t.pos.length / 3, P = Float32Array.from(t.pos), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = t.col[i * t.colN + k]; console.log('teeth', t.mat.name, JSON.stringify(t.mat.pbrMetallicRoughness), 'colour', [0, 1, 2].map(k => { let a = 1, b = 0; for (let i = k; i < c.length; i += 3) { a = Math.min(a, c[i]); b = Math.max(b, c[i]); } return a.toFixed(2) + '..' + b.toFixed(2); }).join(' '));
  const [idx, err] = S.simplifyWithAttributes(t.idx, P, 3, c, 3, [.3, .3, .3], null, 9000 * 3, .05, []), to = new Map(), from = []; const I = Uint16Array.from(idx, i => { if (!to.has(i)) { to.set(i, from.length); from.push(i); } return to.get(i); });
  const pick = (a, s) => Float64Array.from(from.flatMap(i => [...a.slice(i * s, i * s + s)])); console.log('  simplified', t.idx.length / 3, '->', I.length / 3, 'error', err.toFixed(4)); const full = t.shape;
  save('teeth', [{ pos: pick(t.pos, 3), uv: pick(t.uv, 2), shape: k => pick(full(k), 3) }], { nor: put(Int8Array.from(pick(t.nor, 3), v => Math.round(v * 127))), col: put(Uint8Array.from(pick(c, 3), v => Math.round(Math.min(1, v) * 255))), idx: put(I) });
}
let js = Buffer.from(JSON.stringify(H)); js = Buffer.concat([js, Buffer.alloc(-js.length & 3, 32)]); const head = Buffer.alloc(4); head.writeUInt32LE(js.length); writeFileSync(out, Buffer.concat([head, js, ...chunks])); console.log(((4 + js.length + size) / 1048576).toFixed(2), 'MB');

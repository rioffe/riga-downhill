// Takes the bare lower leg and foot out of a Humanoit "Game-ready GLB" and shrinks them for the game, which shows them under a dress and in sandals:
//   node tools/legs.mjs <export.glb> assets/legs.glb <folder with node_modules/meshoptimizer> [triangles=4600]
// With many fewer triangles the skin folds over between the toes, and sparkles there. Only the left one is kept (the game mirrors it), from just above the knee down. The skin's texture becomes a colour at each point, as a
// part of its average, so that every kid can have legs in their own skin tone. JOINTS_0 counts UpLeg, Leg, Foot, ToeBase. Needs ffmpeg.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [src, out, deps, most = 4600] = process.argv.slice(2), { MeshoptSimplifier: S } = await import(pathToFileURL(createRequire(join(deps, 'package.json')).resolve('meshoptimizer'))); await S.ready;
const buf = readFileSync(src), jl = buf.readUInt32LE(12), J = JSON.parse(buf.subarray(20, 20 + jl)), bin = buf.subarray(28 + jl), TOP = .62;
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, GET = { 5121: ['readUInt8', 1, 255], 5123: ['readUInt16LE', 2, 65535], 5125: ['readUInt32LE', 4, 1], 5126: ['readFloatLE', 4, 1] };
const read = i => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], n = N[a.type], [f, w, one] = GET[a.componentType], step = v.byteStride || n * w, o = (v.byteOffset || 0) + (a.byteOffset || 0); return Float64Array.from({ length: a.count * n }, (_, e) => bin[f](o + Math.floor(e / n) * step + e % n * w) / (a.normalized ? one : 1)); };
const node = J.nodes.find(n => n.name === 'Fitted body'), prim = J.meshes[node.mesh].primitives[0], A = prim.attributes, pos = read(A.POSITION), nor = read(A.NORMAL), uv = read(A.TEXCOORD_0), ji = read(A.JOINTS_0), jw = read(A.WEIGHTS_0), all = read(prim.indices);
const names = J.skins[node.skin].joints.map(i => J.nodes[i].name.replace(/^mixamorig:?/, '')), part = ['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase'];
const im = J.images[J.textures[J.materials[prim.material].pbrMetallicRoughness.baseColorTexture.index].source], view = J.bufferViews[im.bufferView], W = 1024;
const px = execFileSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-vf', `scale=${W}:${W}`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { input: bin.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength), maxBuffer: 1 << 28 }), linear = x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;

// one leg, with the points on the texture's seams joined
const map = new Map(), p = [], q = [], c = [], w = [], idx = [];
const point = i => {
  const key = [0, 1, 2].map(k => Math.round(pos[i * 3 + k] * 1e5)).join(); if (map.has(key)) return map.get(key); const at = p.length / 3; map.set(key, at); p.push(...pos.slice(i * 3, i * 3 + 3)); q.push(...nor.slice(i * 3, i * 3 + 3));
  const f = x => Math.min(W - 1, Math.floor((x - Math.floor(x)) * W)), o = (f(uv[i * 2 + 1]) * W + f(uv[i * 2])) * 3; c.push(linear(px[o]), linear(px[o + 1]), linear(px[o + 2]));
  const e = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) { const b = names[ji[i * 4 + k]], n = part.indexOf(b); if (n >= 0) e[n] += jw[i * 4 + k]; else if (/LeftToe/.test(b)) e[3] += jw[i * 4 + k]; } const sum = e.reduce((a, b) => a + b, 0) || 1; w.push(...e.map(x => x / sum)); return at;
};
for (let t = 0; t < all.length; t += 3) { const v = [...all.slice(t, t + 3)]; if (v.every(i => pos[i * 3] > 0 && pos[i * 3 + 1] < TOP)) { const e = v.map(point); if (new Set(e).size === 3) idx.push(...e); } }
const n = p.length / 3, mean = [0, 1, 2].map(k => c.reduce((s, x, i) => i % 3 === k ? s + x : s, 0) / n); c.forEach((x, i) => { c[i] = Math.min(1, x / mean[i % 3] * .8); }); // .8 is the average, so there is room above it
const like = new Float32Array(n * 6); for (let i = 0; i < n; i++) { like.set(q.slice(i * 3, i * 3 + 3), i * 6); like.set(c.slice(i * 3, i * 3 + 3), i * 6 + 3); }
const [small, error] = S.simplifyWithAttributes(Uint32Array.from(idx), Float32Array.from(p), 3, like, 6, [.35, .35, .35, .15, .15, .15], null, most * 3, .02, ['LockBorder']);
const to = new Map(), from = [], tris = Array.from(small, i => { if (!to.has(i)) { to.set(i, from.length); from.push(i); } return to.get(i); });

const pick = (a, s, f, T) => T.from(from.flatMap(i => a.slice(i * s, i * s + s).map(f).concat(s === 3 && T !== Float32Array ? [0] : []))), chunks = [], views = [], acc = []; let size = 0;
const put = (d, type, componentType, count, more = {}, target = 34962, byteStride) => { const b = Buffer.from(d.buffer, d.byteOffset, d.byteLength), pad = -b.length & 3; views.push({ buffer: 0, byteOffset: size, byteLength: b.length, target, ...(byteStride && { byteStride }) }); acc.push({ bufferView: views.length - 1, componentType, count, type, ...more }); chunks.push(b, Buffer.alloc(pad)); size += b.length + pad; return acc.length - 1; };
const P = pick(p, 3, x => x, Float32Array), m = from.length, side = k => [0, 1, 2].map(e => { let r = k ? -9 : 9; for (let i = e; i < P.length; i += 3) r = Math[k ? 'max' : 'min'](r, P[i]); return r; });
const attributes = { POSITION: put(P, 'VEC3', 5126, m, { min: side(0), max: side(1) }), NORMAL: put(pick(q, 3, x => Math.round(x * 127), Int8Array), 'VEC3', 5120, m, { normalized: true }, 34962, 4), COLOR_0: put(pick(c, 3, x => Math.round(x * 255), Uint8Array), 'VEC3', 5121, m, { normalized: true }, 34962, 4), JOINTS_0: put(Uint8Array.from({ length: m * 4 }, (_, i) => i % 4), 'VEC4', 5121, m), WEIGHTS_0: put(pick(w, 4, x => Math.round(x * 255), Uint8Array), 'VEC4', 5121, m, { normalized: true }) }, indices = put(Uint16Array.from(tris), 'SCALAR', 5123, tris.length, {}, 34963);
let json = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'leg', mesh: 0 }], meshes: [{ primitives: [{ attributes, indices }] }], accessors: acc, bufferViews: views, buffers: [{ byteLength: size }] })); json = Buffer.concat([json, Buffer.alloc(-json.length & 3, 32)]);
const head = (...l) => { const b = Buffer.alloc(l.length * 4); l.forEach((x, i) => b.writeUInt32LE(x, i * 4)); return b; }; writeFileSync(out, Buffer.concat([head(0x46546C67, 2, 28 + json.length + size, json.length, 0x4E4F534A), json, head(size, 0x004E4942), ...chunks]));
console.log(`${idx.length / 3} -> ${tris.length / 3} triangles, ${m} points, error ${error.toFixed(4)}, ${((28 + json.length + size) / 1024).toFixed(0)} KB, skin`, mean.map(x => x.toFixed(2)).join(' '));
if (process.env.LOOK) { const a = []; for (let i = 0; i < m; i++) if (P[i * 3 + 1] < .05) a.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); const b = {}; for (const [x, y, z] of a) { const e = b[Math.round(z * 100)] ||= [9, -9, -9]; e[0] = Math.min(e[0], x); e[1] = Math.max(e[1], x); e[2] = Math.max(e[2], y); } console.log(Object.entries(b).sort((x, y) => x[0] - y[0]).map(([z, e]) => z + ': ' + e.map(x => x.toFixed(3)).join(' ')).join('\n')); }

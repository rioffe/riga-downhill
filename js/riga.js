// Riga across the Daugava: a small model of the Old Town, lit and drawn once into the backdrop behind the parks.
import * as THREE from 'three';
import { renderer, quality } from './render.js';
import { mulberry32 } from './sim.js';

/** The backdrop: how wide it is (radians), and the slopes at its bottom and top edges. */
export const VIEW = { wide: 2.6, low: -.056, high: .296 };
const EYE = 46, SHIFT = .092, QUAY = 430, TILES = 8; // metres above the river; the horizon's slope on the backdrop; how far the near bank is
const C = h => new THREE.Color(h), pick = (r, l) => l[r() * l.length | 0];
const WALL = 1, ROOF = 2, BRICK = 3, ARCH = 4, LEAF = 5, WATER = 6, LAND = 7, CLOCK = 8, SLAB = 9, COPPER = 10; // what the shader paints on a face

/** Collects triangles. A place is {x, z, yaw}; everything is modelled facing the river (+z). */
class Model {
  p = []; n = []; c = []; t = [];
  at(az, r, turn = 0, y = 4) { this.o = [Math.sin(az) * r, y, -Math.cos(az) * r]; const a = -az + turn; this.s = Math.sin(a); this.k = Math.cos(a); return this; }
  v(x, y, z) { return [this.o[0] + x * this.k + z * this.s, this.o[1] + y, this.o[2] - x * this.s + z * this.k]; }
  /** A flat face of 3 or 4 local points, anticlockwise from outside; uv in metres (or 0..1). */
  face(q, col, kind, uv) {
    const w = q.map(a => this.v(...a)), [a, b, d] = [w[0], w[1], w[w.length - 1]], u = b.map((v, i) => v - a[i]), e = d.map((v, i) => v - a[i]);
    let n = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
    for (const i of q.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { this.p.push(...w[i]); this.n.push(...n); this.c.push(col.r, col.g, col.b); this.t.push(uv[i][0], uv[i][1], kind); }
  }
  box(x, y, z, w, h, d, col, kind = 0, top = col) {
    const a = w / 2, b = d / 2, Y = y + h, side = (p, q, l) => this.face([[p[0], y, p[1]], [q[0], y, q[1]], [q[0], Y, q[1]], [p[0], Y, p[1]]], col, kind, [[0, 0], [l, 0], [l, h], [0, h]]);
    side([x - a, z + b], [x + a, z + b], w); side([x + a, z + b], [x + a, z - b], d); side([x - a, z - b], [x - a, z + b], d); this.face([[x - a, Y, z + b], [x + a, Y, z + b], [x + a, Y, z - b], [x - a, Y, z - b]], top, 0, [[0, 0], [0, 0], [0, 0], [0, 0]]);
  }
  /** A pitched roof, its ridge along x; hip: how far the ends lean in. */
  roof(x, y, z, w, d, h, col, hip = 0, wall = null, kind = ROOF) {
    const a = w / 2 + .3, b = d / 2 + .4, r = a - hip, s = Math.hypot(b, h), Y = y + h;
    for (const f of [1, -1]) this.face([[x - a * f, y, z + b * f], [x + a * f, y, z + b * f], [x + r * f, Y, z], [x - r * f, Y, z]], col, kind, [[0, 0], [2 * a, 0], [2 * a - hip, s], [hip, s]]);
    for (const f of [1, -1]) this.face([[x + a * f, y, z + b * f], [x + a * f, y, z - b * f], [x + r * f, Y, z]], hip ? col : wall || col, hip ? kind : 0, [[0, 0], [2 * b, 0], [b, s]]);
  }
  /** The same, its gable to the river. */
  gable(x, y, z, w, d, h, col, wall) {
    const a = w / 2, b = d / 2, s = Math.hypot(a, h), Y = y + h;
    this.face([[x - a, y, z + b], [x + a, y, z + b], [x, Y, z + b]], wall, 0, [[0, 0], [w, 0], [a, h]]);
    this.face([[x + a, y, z + b], [x + a, y, z - b], [x, Y, z - b], [x, Y, z + b]], col, ROOF, [[0, 0], [d, 0], [d, s], [0, s]]); this.face([[x - a, y, z - b], [x - a, y, z + b], [x, Y, z + b], [x, Y, z - b]], col, ROOF, [[0, 0], [d, 0], [d, s], [0, s]]);
  }
  /** A tower turned on a lathe with n sides: profile [height, radius, colour?, kind?], each row painting what is above it. */
  lathe(x, z, n, prof, col, kind = 0) {
    const f = Math.PI / n, q = 1 / Math.cos(f); let c = col, k = kind;
    for (let j = 0; j < prof.length - 1; j++) { const [y0, r0, nc, nk] = prof[j], [y1, r1] = prof[j + 1]; if (nc) c = nc; if (nk !== undefined) k = nk;
      for (let i = 0; i < n; i++) { const A = i / n * 2 * Math.PI - f, B = A + 2 * f, p = (r, a, y) => [x + Math.sin(a) * r * q, y, z + Math.cos(a) * r * q], w = 2 * r0 * Math.tan(f), o = i * w; this.face([p(r0, A, y0), p(r0, B, y0), p(r1, B, y1), p(r1, A, y1)], c, k, [[o, y0], [o + w, y0], [o + w, y1], [o, y1]]); } }
  }
  /** Openings let into the sides of a tower of radius r: arched windows, or a clock. */
  open(x, z, r, y, w, h, count, gap, col = C('#15171b'), kind = ARCH, sides = 4) {
    for (let s = 0; s < sides; s++) { const A = s / sides * 2 * Math.PI, sa = Math.sin(A), ca = Math.cos(A), p = (u, v) => [x + sa * (r + .12) + ca * u, v, z + ca * (r + .12) - sa * u];
      for (let i = 0; i < count; i++) { const u = (i - (count - 1) / 2) * gap; this.face([p(u - w / 2, y), p(u + w / 2, y), p(u + w / 2, y + h), p(u - w / 2, y + h)], col, kind, [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['tint', this.c], ['paint', this.t]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g; }
}

const PLASTER = ['#d9c9a0', '#cdb07a', '#e3dcc8', '#c9a27c', '#d8d2c4', '#bfb6a2', '#d6a878', '#c4bfae', '#dfc58f', '#b98f78'].map(C), TILE = ['#86473a', '#95503c', '#74443a', '#8c5a48', '#644038'].map(C), METAL = ['#7d868b', '#62696e', '#8b9192', '#6b5a51', '#5a6561', '#93938a', '#777d80'].map(C);
const COPPERGREEN = C('#5f9a7c'), VERDIGRIS = C('#4f7f68'), BROWN = C('#4a2f22'), REDBRICK = C('#8e5b48'), STONE = C('#b5a487'), GOLD = C('#e0ae45'), PALE = C('#d8d0bf'), IRON = C('#2c2c2b');

function town() {
  const m = new Model(), r = mulberry32(1201), trees = [], keep = []; // keep: [az, r, half width (m), half depth]
  const clear = (az, d, w = 0) => !keep.some(([a, q, hw, hd]) => Math.abs(az - a) * d < hw + w && Math.abs(d - q) < hd + w);
  const tree = (az, d, h, y = 4) => trees.push([az, d, h, y]);
  // ---- the bank: granite, a road, lindens
  const arc = (r0, y0, r1, y1, col, kind) => { const n = 180; for (let i = 0; i < n; i++) { const a = (i / n - .5) * 2.9, b = ((i + 1) / n - .5) * 2.9; m.o = [0, 0, 0]; m.s = 0; m.k = 1; const p = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r]; m.face([p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1)], col, kind, [[a * r0, y0 + r0], [b * r0, y0 + r0], [b * r1, y1 + r1], [a * r1, y1 + r1]]); } };
  for (let d = 150; d < QUAY; d += 28) arc(d, 0, d + 28, 0, C('#3d6a88'), WATER);
  arc(QUAY, 0, QUAY + .8, 4, C('#a08b70'), BRICK); arc(QUAY + .8, 4, QUAY + 5, 4.1, C('#a39a8a'), 0); arc(QUAY + 5, 4.1, QUAY + 17, 4.1, C('#5b5c5e'), 0); arc(QUAY + 17, 4.1, QUAY + 40, 4.1, C('#5f7a3c'), LAND); arc(QUAY + 40, 4, 900, 4, C('#6d675c'), 0); for (let d = 900; d < 7800; d *= 1.3) arc(d, 4, d * 1.3, 4, C(d < 2500 ? '#686a55' : '#48583c'), LAND); arc(7600, 0, 7650, 34, C('#33452f'), 0);

  // ---- landmarks, in the order they stand along the river
  // Riga Castle: white ranges round two fat round towers, and the yellow wing with its green spire
  { const W = C('#d6d1c4'), Y = C('#cfa865'), R = TILE[1]; keep.push([-.9, 508, 92, 34]); m.at(-.88, 500);
    m.box(8, 0, 0, 74, 21, 16, W, WALL); m.roof(8, 21, 0, 74, 16, 9, R, 5); m.box(8, 0, -34, 74, 20, 14, W, WALL); m.roof(8, 20, -34, 74, 14, 8, R, 5); for (const x of [-20, -4, 12, 28]) m.box(x, 25, 1, 1.4, 6, 1.4, W);
    m.lathe(-34, 5, 20, [[0, 9.5], [26, 9.5], [26, 10.2], [28, 10.2, R, ROOF], [28, 10.6], [36, .3, IRON, 0], [41, .1]], W, 0); m.lathe(46, 4, 16, [[0, 5.5], [25, 5.5], [25, 6.2, R, ROOF], [33, .1]], W, 0); m.open(-34, 5, 9.5, 15, 1.2, 2, 1, 0, undefined, ARCH, 8); m.open(-34, 5, 9.5, 8, 1.2, 2, 1, 0, undefined, ARCH, 8);
    m.box(-62, 0, -4, 38, 17, 16, Y, WALL); m.roof(-62, 17, -4, 38, 16, 9, R, 4); m.box(-66, 0, -8, 11, 36, 11, Y, WALL); m.lathe(-66, -8, 8, [[36, 6.2, Y, 0], [37, 6.2, COPPERGREEN, COPPER], [42, 3.6], [43, 3], [49, 2.8], [50, 3.6], [53, 2], [70, .35], [71, 1, GOLD, 0], [72, .1]], COPPERGREEN); m.open(-66, -8, 5.6, 27, 1.6, 4, 2, 4); }
  // Our Lady of Sorrows, pale blue
  { const B = C('#8fb9c4'), T = C('#4f97a3'); keep.push([-.655, 500, 15, 24]); m.at(-.655, 492); m.box(0, 0, -12, 15, 13, 30, B, WALL); m.gable(0, 13, -12, 15, 30, 8, T, B); m.box(0, 0, 5, 7, 23, 7, B, WALL); m.lathe(0, 5, 8, [[23, 3.9], [24, 3.6], [27, 2], [28, 1.8], [38, .1]], T, COPPER); m.open(0, 5, 3.5, 15, 1.6, 4, 1, 0); }
  // Hotel Latvija, twenty-six storeys of 1979
  { keep.push([-.925, 1500, 40, 24]); m.at(-.925, 1500, .32); m.box(0, 0, 0, 58, 96, 17, C('#8d979d'), SLAB); m.box(-6, 96, 0, 34, 7, 12, C('#7b8488'), 0); m.box(0, 0, 14, 84, 11, 40, C('#a5a59d'), SLAB); }
  // St James's: brick tower, green needle
  { keep.push([-.71, 610, 17, 40]); m.at(-.71, 610); m.box(0, 0, -30, 20, 17, 48, REDBRICK, BRICK); m.gable(0, 17, -30, 22, 48, 15, TILE[2], REDBRICK); m.lathe(0, 0, 4, [[0, 5.6], [40, 5.6], [40, 6.1], [41, 6.1], [41, 5.7], [47, 4, COPPERGREEN, COPPER], [85, .25], [86, .9, GOLD, 0], [87, .1]], REDBRICK, BRICK); m.open(0, 0, 5.6, 31, 1.7, 6, 2, 3.8); m.open(0, 0, 5.6, 22, 1.5, 5, 2, 3.8); m.open(0, 0, 5.6, 12, 1.5, 6, 1, 0); m.open(0, 0, 5.5, 41.3, 2.4, 2.4, 1, 0, PALE, CLOCK);
    m.at(-.735, 560); m.lathe(0, 0, 4, [[0, 4], [21, 4], [21, 4.4], [34, .1, BROWN, ROOF]], C('#d8c288'), WALL); }
  // St Saviour's, the English church: red brick, slim spire
  { keep.push([-.525, 500, 10, 24]); m.at(-.525, 490); m.box(0, 0, -14, 12, 12, 26, C('#8f5240'), BRICK); m.gable(0, 12, -14, 13, 26, 9, METAL[1], C('#8f5240')); m.lathe(0, 2, 4, [[0, 2.9], [24, 2.9], [24, 3.2], [25, 2.6], [46, .1]], C('#9a5b46'), BRICK); m.open(0, 2, 2.9, 15, 1.3, 6, 1, 0); for (const x of [-2.6, 2.6]) for (const z of [-.6, 4.6]) { m.lathe(x, z, 4, [[23, .5], [27, .5], [31, .05]], C('#9a5b46'), 0); } }
  // the Dome: a great brick tower under a dark copper bell, a lantern and a small onion
  { keep.push([-.34, 640, 34, 52]); m.at(-.34, 620); m.box(6, 0, -44, 42, 18, 70, REDBRICK, BRICK); m.gable(6, 18, -44, 44, 70, 20, METAL[1], REDBRICK); m.box(0, 0, -76, 60, 16, 20, REDBRICK, BRICK); m.roof(0, 16, -76, 60, 20, 14, VERDIGRIS, 0, REDBRICK, COPPER);
    m.lathe(0, 0, 4, [[0, 9.6], [19, 9.6], [19, 10], [20, 10], [20, 9.4], [46, 9.4], [46, 10.4, PALE, 0], [47.4, 10.4], [47.4, 9.8, BROWN, COPPER], [49, 9.8]], REDBRICK, BRICK);
    m.lathe(0, 0, 8, [[49, 9.7], [52, 9.9], [55, 9.5], [58, 8.2], [61, 6.4], [63, 5.4], [64, 5.8], [65, 5.8], [65, 4.1], [74, 3.9], [74, 5], [75, 5], [76.5, 4.6], [79, 4.5], [81, 3.6], [83, 2], [85, 1.2], [87, 1.1], [88, 1.5], [89, .5], [95, .15], [95.2, .7, GOLD, 0], [96.2, .1]], BROWN, COPPER);
    for (const y of [23, 34]) m.open(0, 0, 9.4, y, 2.3, y < 30 ? 7 : 8, 3, 5); m.open(0, 0, 9.6, 8, 1.8, 7, 3, 5); m.open(0, 0, 9.2, 50, 4.6, 4.6, 1, 0, PALE, CLOCK); m.open(0, 0, 4, 66, 1.7, 6.4, 1, 0, undefined, ARCH, 8); for (const y of [32, 44.6]) m.lathe(0, 0, 4, [[y, 9.7], [y + .7, 9.7]], PALE, 0); }
  // St Peter's: three galleries one above another, and the needle with its cockerel, 123 m up
  { keep.push([-.015, 735, 26, 60]); m.at(-.015, 710); m.box(0, 0, -44, 34, 28, 74, C('#8a5848'), BRICK); m.gable(0, 28, -44, 36, 74, 16, TILE[3], C('#8a5848')); for (const x of [-20, 20]) { m.box(x, 0, -44, 10, 14, 66, C('#8a5848'), BRICK); m.roof(x, 14, -44, 10, 66, 5, TILE[2], 3); }
    m.lathe(0, 0, 4, [[0, 8], [22, 8], [22, 8.4, PALE, 0], [23, 8.4], [23, 7.8, STONE, BRICK], [44, 7.8], [44, 8.8, PALE, 0], [45.4, 8.8], [45.4, 7.6, VERDIGRIS, COPPER], [48, 7.4]], STONE, BRICK); m.open(0, 0, 7.8, 27, 2, 11, 3, 4.4); m.open(0, 0, 8, 8, 2, 9, 3, 4.4); m.open(0, 0, 7.7, 39.6, 3.8, 3.8, 1, 0, C('#1d1f22'), CLOCK);
    m.lathe(0, 0, 8, [[48, 7.3], [50.5, 7], [53, 5.6], [54.5, 5], [54.5, 5.9], [55.5, 5.9], [55.5, 4.6], [63, 4.5], [63, 5.8], [64, 5.8], [66, 5.4], [68, 4.2], [69, 3.7], [69, 4.6], [70, 4.6], [70, 3.4], [77, 3.3], [77, 4.4], [78, 4.4], [79.6, 4], [81, 3], [82, 2.6], [82, 3.3], [82.8, 3.3], [82.8, 2.3], [88, 2.2], [88, 3], [89, 3], [91, 2.2], [93, 1.5], [118, .2], [118.4, .9, GOLD, 0], [119.6, .9], [120, .15], [122, .7], [123.4, .1]], VERDIGRIS, COPPER);
    m.open(0, 0, 4.55, 56.2, 2.2, 6, 1, 0, undefined, ARCH, 8); m.open(0, 0, 3.35, 70.7, 1.7, 5.6, 1, 0, undefined, ARCH, 8); m.open(0, 0, 2.25, 83.2, 1.1, 4.2, 1, 0, undefined, ARCH, 8); }
  // St John's, behind; a stepped gable and a thin green spike
  { keep.push([-.07, 830, 14, 26]); m.at(-.07, 820); m.box(0, 0, -14, 20, 18, 34, C('#a35a3a'), BRICK); m.gable(0, 18, -14, 21, 34, 19, TILE[0], C('#a35a3a')); m.lathe(0, 0, 8, [[34, 1.5], [41, 1.4], [42, 1.9], [58, .1]], COPPERGREEN, COPPER); }
  // the Central Market's five hangars, built for zeppelins
  { keep.push([.25, 560, 104, 86]); m.at(.25, 575); for (let i = 0; i < 5; i++) { const x = (i - 2) * 39, z = i ? -26 : -6, R = 17, H = i ? 20 : 25, L = 66, pts = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI; pts.push([x + Math.cos(a) * R, 4 + Math.pow(Math.sin(a), .8) * H]); }
      for (let k = 0; k < 12; k++) { const [a, b] = pts[k], [c, d] = pts[k + 1]; m.face([[a, b, z], [a, b, z - L], [c, d, z - L], [c, d, z]], METAL[2], ROOF, [[0, k * 4], [L, k * 4], [L, k * 4 + 4], [0, k * 4 + 4]]); m.face([[x, 4, z], [a, b, z], [c, d, z]], C('#cdb58a'), 0, [[0, 0], [1, 0], [1, 1]]); }
      m.box(x, 0, z - L / 2, 35, 5, L, C('#cbb48c'), WALL); for (const u of [-9, -4.5, 0, 4.5, 9]) { const h = 15 - Math.abs(u) * .7; m.face([[x + u - 1.6, 6, z + .3], [x + u + 1.6, 6, z + .3], [x + u + 1.6, 6 + h, z + .3], [x + u - 1.6, 6 + h, z + .3]], C('#3a4650'), ARCH, [[0, 0], [1, 0], [1, 1], [0, 1]]); } } }
  // the Academy of Sciences, Stalin's birthday cake
  { const A = C('#c9b08e'); keep.push([.47, 1190, 45, 34]); m.at(.47, 1190, -.2); m.box(0, 0, 0, 78, 30, 30, A, WALL); for (const x of [-36, 36]) m.box(x, 0, 6, 12, 38, 30, A, WALL); m.box(0, 30, 0, 34, 32, 26, A, WALL); for (const x of [-15, 15]) for (const z of [-11, 11]) m.lathe(x, z, 4, [[62, 1.6], [67, 1.4], [71, .1]], A); m.box(0, 62, 0, 23, 17, 19, A, WALL); m.box(0, 79, 0, 14, 11, 13, A, WALL); m.lathe(0, 0, 8, [[90, 5], [94, 4.6], [95, 3.4], [100, 3], [102, 1.6], [116, .1]], C('#a08a6b')); }
  // the television tower on Zaķusala, finished in 1986: three legs, a cabin, a mast, 368 m
  { const G = C('#b9bec2'); keep.push([.79, 2350, 60, 60]); m.at(.79, 2350, 0, 0); for (let l = 0; l < 3; l++) { const a = l / 3 * 2 * Math.PI + .3, R = y => 40 * (1 - y / 100) ** 1.6 + 3; for (let y = 0; y < 90; y += 10) { const P = (y, d, e) => { const q = R(y); return [Math.sin(a) * q + Math.cos(a) * d + Math.sin(a) * e, y, Math.cos(a) * q - Math.sin(a) * d + Math.cos(a) * e]; }, h = y + 10; for (const [d, e] of [[[-3, 3], 3], [[3, -3], -3]]) m.face([P(y, d[0], e), P(y, d[1], e), P(h, d[1], e), P(h, d[0], e)], G, 0, [[0, 0], [0, 0], [0, 0], [0, 0]]); for (const d of [3, -3]) m.face([P(y, d, d), P(y, d, -d), P(h, d, -d), P(h, d, d)], G, 0, [[0, 0], [0, 0], [0, 0], [0, 0]]); } }
    m.lathe(0, 0, 10, [[84, 6], [92, 5.5], [97, 12], [104, 12.5], [106, 8], [110, 5], [200, 4.4], [204, 8], [212, 8], [215, 4], [222, 3.6], [222, 2.6, C('#c4553c'), 0], [262, 2.4], [262, 2, G, 0], [300, 1.8], [300, 1.3, C('#c4553c'), 0], [340, 1.1], [340, .7, G, 0], [368, .4]], G); }
  // the Orthodox cathedral, St Gertrude's, St Paul's and other churches farther off
  { keep.push([-.79, 1290, 26, 26]); m.at(-.79, 1290); const Y = C('#d3b77e'); m.box(0, 0, 0, 34, 22, 34, Y, WALL); m.lathe(0, 0, 12, [[22, 8], [32, 8], [32, 8.6, C('#a08a45'), COPPER], [36, 8.2], [40, 6], [43, 2.2], [46, 1], [51, .1]], Y); for (const x of [-12, 12]) m.lathe(x, 10, 8, [[22, 3], [29, 3], [29, 3.4, C('#a08a45'), COPPER], [32, 2.6], [34, .8], [38, .1]], Y); }
  for (const [az, d, h, col] of [[-1.17, 1900, 63, REDBRICK], [-1.1, 1750, 58, REDBRICK], [-.44, 1700, 60, C('#8b5a44')], [.1, 1450, 44, STONE], [.17, 1900, 52, REDBRICK], [.62, 1500, 50, REDBRICK], [.98, 1300, 56, REDBRICK], [1.12, 1700, 52, STONE], [-.2, 2300, 60, REDBRICK]]) { keep.push([az, d, 12, 24]); m.at(az, d); m.box(0, 0, -16, 16, 16, 34, col, BRICK); m.gable(0, 16, -16, 17, 34, 10, METAL[1], col); m.lathe(0, 0, 4, [[0, 4], [h * .55, 4], [h * .55, 4.3, COPPERGREEN, COPPER], [h, .1]], col, BRICK); }
  // power station and factory chimneys, water towers
  for (const [az, d, h] of [[-.3, 3600, 90], [.36, 3300, 100], [.4, 3350, 100], [1.05, 2900, 80], [-1.02, 3100, 80]]) { m.at(az, d); m.lathe(0, 0, 8, [[0, 4], [h, 2.4]], C('#a38b80')); }

  // ---- houses, street after street
  const house = (az, d, w, dp, fl, o = {}) => {
    const wall = o.wall || pick(r, PLASTER), h = fl * 3.4 + 1.2, red = r() < (o.red ?? .5), col = pick(r, red ? TILE : METAL), pitch = red ? .9 : .5; m.at(az, d, (r() - .5) * (o.turn ?? .5)); m.box(0, 0, 0, w, h, dp, wall, WALL, col);
    if (r() < (o.flat ?? .04)) { m.box(w * .2, h, 0, 5, 3, 4, wall); return; }
    if (w < 13 && r() < .55) m.gable(0, h, 0, w, dp, w * .5 * (pitch + .25), col, wall); else { m.roof(0, h, 0, w, dp, dp * .5 * pitch, col, r() < .5 ? dp * .35 : 0, wall); if (d < 800 && w > 12) for (let x = -w / 2 + 4; x < w / 2 - 3; x += 5.5) if (r() < .7) { m.box(x, h + .6, dp * .27, 1.8, 2.2, 2.4, wall, 0, col); m.open(x, dp * .27, 1.2, h + 1.1, 1, 1.3, 1, 0, undefined, 0, 1); } }
    if (d < 1500) for (let i = 0, n = 1 + r() * 3; i < n; i++) m.box((r() - .5) * w * .8, h + dp * .12, (r() - .5) * 3, 1, dp * .5 * pitch + .6, 1.3, r() < .5 ? TILE[2] : PALE);
  };
  for (let a = -1.4; a < 1.4;) { const w = 20 + r() * 26, d = QUAY + 66, da = w / d; if (clear(a + da / 2, d, w * .5 + 2)) house(a + da / 2, d, w - .4, 14, 3 + (r() * 2.4 | 0), { turn: .04, red: .3, wall: pick(r, [PLASTER[2], PLASTER[4], PLASTER[0], PLASTER[8], PLASTER[7]]) }); a += da + (r() < .2 ? .02 : 0); } // along the embankment
  for (let d = QUAY + 88; d < 960; d += 15 + r() * 7) for (let a = -1.4; a < 1.4;) { const w = 8 + r() * 16, da = w / d; if (r() < .88 && clear(a + da / 2, d, w * .4)) house(a + da / 2, d + (r() - .5) * 8, w, 10 + r() * 4, 2 + (r() * 3.6 | 0), { red: .56 }); else if (r() < .3 && clear(a, d, 6)) tree(a, d, 11 + r() * 5); a += da * (1 + r() * .16); }
  for (let d = 975; d < 4600; d *= 1.028) for (let a = -1.4; a < 1.4;) { const w = 18 + r() * 34, da = w / d; if (r() < .8 - d / 9000 && clear(a + da / 2, d, w * .5)) house(a + da / 2, d + (r() - .5) * 20, w, 14, 4 + (r() * 3 | 0), { red: .3, flat: .2 + d / 9000 }); else if (r() < .5) tree(a, d, 12 + r() * 7); a += da * (1.05 + r() * .4); }
  for (let i = 0; i < 90; i++) { m.at((r() - .5) * 2.8, 3500 + r() * 2600, (r() - .5) * 1.5); m.box(0, 0, 0, 40 + r() * 60, r() < .3 ? 40 : 27, 13, C('#cfccc2'), SLAB); } // the new districts
  // ---- trees: lindens on the embankment, the castle garden, the canal
  for (let a = -1.4; a < 1.4; a += .0155) { const at = Math.abs(a + .87) < .13 || Math.abs(a - .25) < .17; if (r() < (at ? .4 : .9)) tree(a + (r() - .5) * .006, QUAY + 22 + r() * 3, 7.5 + r() * 4); if (!at && r() < .62 + .4 * Math.sin(a * 9)) tree(a + .007, QUAY + 35 + r() * 5, 9 + r() * 6); }
  for (let i = 0; i < 70; i++) tree(-1.14 + (r() - .5) * .2, QUAY + 30 + r() * 60, 15 + r() * 8); for (let i = 0; i < 46; i++) tree(-.45 + (r() - .5) * .16, QUAY + 40 + r() * 40, 14 + r() * 8); for (let i = 0; i < 160; i++) { const a = (r() - .5) * 2.7; tree(a, 940 + r() * 45, 15 + r() * 6); }
  return { geo: m.geometry(), trees };
}

/** One crown: small clumps on a dome, so that light and shade break it up. */
function crown() {
  const r = mulberry32(5), P = [], N = [], base = new THREE.IcosahedronGeometry(1, 1), q = base.attributes.position;
  for (let k = 0; k < 46; k++) { const a = k * 2.4, y = k / 45, R = .36 * Math.sqrt(Math.max(0, 1 - (y * 1.75 - .8) ** 2)) * (.75 + r() * .4), c = [Math.sin(a) * R, .3 + y * .6, Math.cos(a) * R], s = .075 + r() * .065; for (let i = 0; i < q.count; i++) { const v = [q.getX(i), q.getY(i), q.getZ(i)], j = .85 + .3 * Math.abs(Math.sin(v[0] * 9.1 + v[1] * 7.3 + v[2] * 5.7 + k)); P.push(...v.map((u, e) => c[e] + u * s * j)); const n = [v[0] * .75 + c[0] * 1.6, v[1] * .75 + (c[1] - .5) * 1.3, v[2] * .75 + c[2] * 1.6], l = Math.hypot(...n) || 1; N.push(...n.map(u => u / l)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}

const VERT = `
  #ifdef SHADOW
  #define OUT(w) gl_Position = uShadow * w;
  #else
  uniform float uTile;
  // the backdrop is a cylinder round the eye: across is the angle, up is the slope
  #define OUT(w) { float r = length(w.xz), a = atan(w.x, -w.z) / ${VIEW.wide.toFixed(4)} + .5, y = ((w.y - ${EYE.toFixed(1)}) / r + ${SHIFT.toFixed(4)} - (${VIEW.low.toFixed(4)})) / ${(VIEW.high - VIEW.low).toFixed(4)}; gl_Position = vec4((a * ${TILES}. - uTile) * 2. - 1., y * 2. - 1., r / 4500. - 1., 1.); }
  #endif
  uniform mat4 uShadow; varying vec3 vN, vW, vC, vP; varying vec4 vS;
  #ifndef USE_INSTANCING
  attribute vec3 tint, paint;
  #endif
  void main(){
    vec4 w = vec4(position, 1.); vN = normal;
    #ifdef USE_INSTANCING
    w = instanceMatrix * w; vN = mat3(instanceMatrix) * normal; vC = instanceColor; vP = vec3(position.xy, 5.);
    #else
    vC = tint; vP = paint;
    #endif
    vW = w.xyz; vS = uShadow * vec4(w.xyz + normalize(vN) * .5, 1.); OUT(w)
  }`;
const FRAG = `
  uniform sampler2D uDepth; uniform float uSnow, uNight; uniform vec3 uSun, uSunCol, uSky, uHaze; uniform float uTexel; varying vec3 vN, vW, vC, vP; varying vec4 vS;
  float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
  float fb(vec2 p){ return vn(p) * .55 + vn(p * 2.1 + 7.) * .3 + vn(p * 4.3 + 3.) * .15; }
  float lit(){ vec3 s = vS.xyz * .5 + .5; float l = 0.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) l += step(s.z - .0006, texture2D(uDepth, s.xy + vec2(i, j) * uTexel).r); return l / 9.; }
  void main(){
    #ifdef SHADOW
    gl_FragColor = vec4(1.);
    #else
    vec3 n = normalize(vN), c = vC; int k = int(vP.z + .5); vec2 u = vP.xy; float d = length(vW.xz), shine = 0., keepLit = 1.;
    float fine = 1. - smoothstep(900., 2600., d);
    if (k == ${WALL}) { // storeys of windows, a cornice line, weathered plaster
      vec2 g = vec2(u.x / 2.7, (u.y - .9) / 3.4), f = fract(g), e = fwidth(g); vec2 a = smoothstep(vec2(.3, .24) - e, vec2(.3, .24) + e, f) * (1. - smoothstep(vec2(.7, .76) - e, vec2(.7, .76) + e, f)), b = smoothstep(vec2(.22, .17) - e, vec2(.22, .17) + e, f) * (1. - smoothstep(vec2(.78, .83) - e, vec2(.78, .83) + e, f));
      float w = a.x * a.y * step(0., g.y), id = h1(floor(g) + floor(vW.xz * .02)); c *= .86 + .22 * fb(vW.xy * .25 + vW.z * .1); c = mix(c, c * 1.18, b.x * b.y * fine * .8); c = mix(c, id > .86 ? vec3(.55, .5, .42) : vec3(.05, .06, .075) * (1. + id), w * mix(.4, .85, fine)); shine = w * step(.72, id) * .35;
    } else if (k == ${SLAB}) { vec2 g = vec2(u.x / 3.1, u.y / 3.3), f = fract(g), e = fwidth(g); float w = smoothstep(.34 - e.y, .34 + e.y, f.y) * smoothstep(.12 - e.x, .12 + e.x, f.x); c = mix(c * 1.1, vec3(.09, .12, .15) * (.7 + .8 * h1(floor(g))), w * .8); shine = w * .12;
    } else if (k == ${ROOF}) { c *= .72 + .5 * fb(vW.xz * .35 + u * .3); c *= 1. - .16 * fine * smoothstep(.55, .95, abs(fract(u.y * 1.2) - .5) * 2.) - .1 * fine * step(.8, fract(u.x * .8));
    } else if (k == ${BRICK}) { c *= .74 + .42 * fb(vW.xy * vec2(.4, .7) + vW.z * .3); c *= 1. - .1 * step(.86, fract(u.y * .5));
    } else if (k == ${COPPER}) { c *= .7 + .55 * fb(vec2(u.x * 1.4, u.y * .16)); c = mix(c, vec3(.07, .06, .05), .35 * smoothstep(.55, .8, vn(u * vec2(.9, .12) + 9.))); shine = .05;
    } else if (k == ${ARCH}) { vec2 q = vec2(u.x - .5, max(0., u.y - .72) * 1.9); if (length(q) > .5) discard; c *= .7 + .6 * h1(floor(u * vec2(2., 6.)));
    } else if (k == ${CLOCK}) { float r = length(u - .5); if (r > .5) discard; vec2 q = u - .5; float hand = min(max(abs(q.x), -min(q.y, 0.) * 9.), max(abs(q.y - q.x * .4) * 1.1, step(q.x, 0.) * 1.)); c = mix(c, vec3(.75, .55, .2), max(step(.42, r), max(step(abs(r - .35), .035) * step(.5, fract(atan(q.y, q.x) * 1.9099)), step(hand, .03) * step(r, .34))));
    } else if (k == ${LEAF}) { float f = fb(vW.xy * 1.1 + vW.z * .7); c *= (.35 + 1.1 * f) * (.55 + .6 * smoothstep(.25, .85, u.y)); n = normalize(n + (vec3(vn(vW.xy * 1.7), vn(vW.yz * 1.7 + 5.), vn(vW.zx * 1.7 + 9.)) - .5) * 1.1);
    } else if (k == ${LAND}) { c *= .6 + .8 * fb(vW.xz * (d < 900. ? .15 : .02)); }
    if (uSnow > .5) { // snow on roofs, ledges and ground, rime on the trees
      float lies = k == ${LAND} ? 1. : k == ${LEAF} ? .5 + .4 * n.y : k == ${WATER} ? 0. : smoothstep(.2, .55, n.y) * (k == ${COPPER} ? .55 : .93); lies *= .82 + .3 * fb(vW.xz * .2 + vW.y * .3); c = mix(k == ${LEAF} ? vec3(.30, .27, .27) : c, vec3(.80, .85, .94), clamp(lies, 0., 1.)); if (k == ${WALL} && shine > 0.) { c = mix(c, vec3(1.5, .92, .4), .75); }
    }
    vec3 L;
    if (uSnow > .5 && k == ${WATER}) { // the river is frozen: grey ice, and snow blown across it in tongues
      float w = fb(vW.xz * vec2(.012, .05) + 4.), t = fb(vW.xz * vec2(.05, .16)); c = mix(vec3(.36, .45, .56), vec3(.74, .79, .88), smoothstep(.36, .6, w + (t - .5) * .4)); L = c * (uSunCol * .5 + uSky * 1.1);
    } else if (k == ${WATER}) { // sky in the ripples, the bank's trees and towers dark in it near the wall
      float a = atan(vW.x, -vW.z), z = ${QUAY.toFixed(1)} - d, w = fb(vec2(a * 160., d * .55)), s = fb(vec2(a * 600., d * 1.6)); c = mix(vec3(.10, .2, .3), uSky * 1.25, .35 + .5 * w); c = mix(c, vec3(.05, .075, .05), (1. - smoothstep(4., 70., z + (w - .5) * 46.)) * .75); c += uSunCol * .16 * smoothstep(.62, .85, s); L = c;
    } else { float s = lit(), l = max(0., dot(n, uSun)); if (k == ${LEAF}) l = l * .75 + .12; L = c * (uSunCol * l * s + uSky * (.55 + .45 * n.y) + vec3(.10, .085, .06) * (1. - n.y)) + shine * (uSky + uSunCol * s * .6); }
    if (uNight > .5) { // floodlit from below, with lights in the windows
      float up = exp(-max(0., vW.y) * .03); L = min(c, vec3(1.)) * (vec3(.05, .068, .125) * (.6 + .5 * n.y) + (k == ${LEAF} || k == ${LAND} || k == ${WATER} ? vec3(0.) : vec3(.34, .21, .095) * (.35 + up) * (1. - .5 * n.y)));
      if (k == ${WALL}) L += vec3(1.9, 1.02, .36) * shine * 3.4; if (k == ${SLAB}) L += vec3(1.6, 1., .45) * shine * 6. * step(.62, h1(floor(vec2(u.x / 3.1, u.y / 3.3)) + 3.));
    }
    float f = 1. - exp(-max(0., d - 250.) * .00026); L = mix(L, uHaze, max(f * .92, smoothstep(3500., 7000., d)));
    L = mix(L, uHaze, smoothstep(.02, -.02, (vW.y - ${EYE.toFixed(1)}) / d + ${SHIFT.toFixed(4)} - (${(VIEW.low + .016).toFixed(4)}))); // and mist along the lower edge
    gl_FragColor = vec4(L / 1.5, 1.) * (1. - smoothstep(5200., 7600., d) * smoothstep(-.012, -.003, (vW.y - ${EYE.toFixed(1)}) / d)); // (the backdrop shows it 1.5 times as bright)
    #endif
  }`;

let kit, target, owner;
function build() {
  const { geo, trees } = town(), r = mulberry32(9), un = { uShadow: { value: new THREE.Matrix4() }, uTile: { value: 0 }, uDepth: { value: null }, uTexel: { value: 0 }, uSnow: { value: 0 }, uNight: { value: 0 }, uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() } };
  const mat = defines => new THREE.ShaderMaterial({ uniforms: un, defines, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false });
  const scene = new THREE.Scene(), houses = new THREE.Mesh(geo), wood = new THREE.InstancedMesh(crown(), undefined, trees.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  trees.forEach(([a, d, h, y], i) => { const w = h * (.85 + r() * .35); wood.setMatrixAt(i, M.compose(new THREE.Vector3(Math.sin(a) * d, y - h * .1, -Math.cos(a) * d), Q.setFromAxisAngle(Y, r() * 6.28), new THREE.Vector3(w, h * 1.1, w))); wood.setColorAt(i, col.setHSL(.22 + r() * .07, .34 + r() * .16, .13 + r() * .07)); });
  scene.add(houses, wood); for (const o of [houses, wood]) o.frustumCulled = false; return { scene, un, seen: mat({}), cast: mat({ SHADOW: 1 }), houses, wood };
}

/** Draws the city for one hill. side: which side the sun is on, -1 left or 1 right; haze: the colour of the air there. */
export function drawRiga(who, side, haze, warm = 0, snow = false, night = false) {
  const big = quality.tier === 'low' ? 512 : 1024; if (target && owner === who && target.height === big) return target.texture; owner = who; kit ||= build(); const { un, scene } = kit;
  const gl = renderer, before = gl.getRenderTarget(), auto = gl.autoClear, alpha = gl.getClearAlpha(), clear = gl.getClearColor(new THREE.Color()), shadows = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; gl.autoClear = false; gl.setClearColor(0, 0);
  if (target?.height !== big) { target?.dispose(); target = new THREE.WebGLRenderTarget(big * 8, big, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }); }
  // The park's sun stands beyond the town. Here it is brought round to the near side, or every wall would be in shade.
  un.uSun.value.set(side * .62, .5 - .14 * warm, .72).normalize(); un.uSunCol.value.setRGB(1.32, 1.02 - .08 * warm, .7 - .14 * warm); un.uSky.value.setRGB(.30, .38, .50); un.uSnow.value = snow ? 1 : 0; un.uNight.value = night ? 1 : 0; un.uHaze.value.copy(haze); if (!night) un.uHaze.value.lerp(new THREE.Color(.42, .52, .64), .35);
  const cam = new THREE.OrthographicCamera(-1500, 1500, 1100, -1100, 1, 6000); cam.position.copy(un.uSun.value).multiplyScalar(3000).add(new THREE.Vector3(0, 0, -900)); cam.lookAt(0, 0, -900); cam.updateMatrixWorld(); un.uShadow.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const S = big * 4, map = new THREE.WebGLRenderTarget(S, S, { depthTexture: new THREE.DepthTexture(S, S, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), draw = m => { kit.houses.material = kit.wood.material = m; gl.render(scene, cam); };
  un.uDepth.value = null; gl.setRenderTarget(map); gl.clear(); draw(kit.cast); un.uDepth.value = map.depthTexture; un.uTexel.value = 1 / S;
  // slice by slice at twice the size, then shrunk into the backdrop
  const slice = new THREE.WebGLRenderTarget(big * 2, big * 2, { samples: 4, type: THREE.HalfFloatType }), copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: slice.texture } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){ gl_FragColor = min(texture2D(t, v), 1.); }', depthTest: false, depthWrite: false, toneMapped: false })), flat = new THREE.Scene(); copy.frustumCulled = false; flat.add(copy); target.scissorTest = true;
  for (let i = 0; i < TILES; i++) { un.uTile.value = i; gl.setRenderTarget(slice); gl.clear(); draw(kit.seen); target.viewport.set(i * big, 0, big, big); target.scissor.set(i * big, 0, big, big); target.texture.generateMipmaps = i === TILES - 1; gl.setRenderTarget(target); gl.clear(); gl.render(flat, cam); }
  map.depthTexture.dispose(); map.dispose(); slice.dispose(); copy.geometry.dispose(); copy.material.dispose(); gl.setRenderTarget(before); gl.autoClear = auto; gl.setClearColor(clear, alpha); gl.shadowMap.autoUpdate = shadows; return target.texture;
}

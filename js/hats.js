// Helmets, caps and beanies, shaped over the head they are worn on. Everything here lies on one surface, the form of a head: a direction round it
// (az, 0 at the face, towards the left ear), how far down from the crown (phi, a quarter turn at the widest), and how far off it (o, metres).
// Shells, straps, goggles and stitches are all laid on that surface, so nothing cuts through anything else. Hair is pressed under it by `press`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, mulberry32 } from './sim.js';
import { tex, canvasTex, tiled } from './assets.js';
import { grow, furMaterial } from './fur.js';

const PI = Math.PI, HALF = PI / 2, DOWN = .1; // below the widest part the form goes straight down, DOWN metres to a radian
/** Half width, height of the crown, reach to the front and back, and middle: the skinned heads with their hair pressed flat, and the modelled ones. */
export const FORMS = { real: { a: .084, h: .087, f: .101, b: .098, z: .004, ear: .009 }, model: { a: .102, h: .122, f: .106, b: .112, z: -.003, ear: .004, up: .036 } }; // up: how much higher their brow is
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function at(F, az, phi, o, out = new THREE.Vector3()) {
  const s = Math.sin(az), c = Math.cos(az), low = phi > HALF, y = low ? -(phi - HALF) * DOWN : (F.h + o) * Math.cos(phi), r = low ? 1 : Math.sin(phi), ear = low ? F.ear * smooth(-y, 0, .035) * s ** 4 : 0;
  return out.set((F.a + o + ear) * r * s, y, ((c > 0 ? F.f : F.b) + o) * r * c + F.z);
}
/** The phi at which the form is y high. */
const phiAt = (F, q, o = 0, y = q + (F.up || 0)) => y > 0 ? Math.acos(Math.min(1, y / (F.h + o))) : HALF - y / DOWN;

// Where each hat ends, as heights at angles from the face round to the back.
const line = pts => az => { const q = Math.abs(az); for (let i = 1; i < pts.length; i++) if (q <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], smooth(q, pts[i - 1][0], pts[i][0])); return pts.at(-1)[1]; };
export const EDGE = { helmet: line([[0, .02], [.8, .017], [1.38, -.072], [PI, -.066]]), cap: line([[0, .016], [1.5, .001], [PI, -.02]]), knit: line([[0, .006], [1.5, -.03], [PI, -.046]]), ushanka: line([[0, .004], [.9, .0], [1.35, -.055], [PI, -.062]]) };

const SKIN = .93, TIE = .045; // how far out the scalp is, as a part of the form; height at which plaits and ponytails are tied
/** Moves a point of the hair, given in the hat's space, to where it lies with that hat on: flat on the skull under it, and free again further down.
 *  tail: this hair is tied behind; what hangs from the tie is let out below the hat instead. */
export function press(v, hat, tail = false, F = FORMS.real) {
  const y = v.y, z = v.z - F.z, x0 = v.x, z0 = v.z, az = Math.atan2(v.x / F.a, z / (z > 0 ? F.f : F.b)), flat = Math.hypot(v.x / F.a, z / (z > 0 ? F.f : F.b)), r = y > 0 ? Math.hypot(flat, y / F.h) : flat; if (r < SKIN) return v;
  const to = SKIN + (1 - SKIN) * (1 - Math.exp(-(r - SKIN) / (1 - SKIN))), below = EDGE[hat](az) - y, k = 1 - smooth(below, .002, .045), q = Math.min(lerp(1, to / r, k), Math.max(to, 1.02 + Math.max(0, below) * 3.2) / r);
  v.x *= q; v.z = z * q + F.z; if (y > 0) v.y *= q;
  const w = tail ? smooth(-z0, .115, .14) : 0; if (w > 0) { const drop = TIE - y, out = smooth(drop, .0, .2); v.lerp(press.t.set(x0, EDGE[hat](PI) + .012 - drop * .86, z0 + lerp(.066, .02, out)), w); }
  return v;
}
press.t = new THREE.Vector3();

// ---------------------------------------------------------------- shapes
const cache = {}, once = (k, f) => cache[k] ||= f();
/** A cloth of n by m laid round the head: put(az, j / m, p) sets p. Closed at the back, where its normals are joined. map(az, j / m) -> [u, v]. */
function cloth(n, m, put, map) {
  const pos = new Float32Array((n + 1) * (m + 1) * 3), uv = [], idx = [], p = new THREE.Vector3();
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    put((i % n) / n * 2 * PI - PI, j / m, p); pos.set([p.x, p.y, p.z], (j * (n + 1) + i) * 3); uv.push(...(map ? map(i / n * 2 * PI - PI, j / m) : [i / n, 1 - j / m]));
    if (i && j) { const o = j * (n + 1) + i, u = o - n - 1; idx.push(u - 1, o - 1, u, u, o - 1, o); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j <= m; j++) { const a = j * (n + 1), b = a + n; p.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, p.x, p.y, p.z); N.setXYZ(b, p.x, p.y, p.z); }
  if (p.fromArray(pos, 0).distanceTo(at.p.fromArray(pos, 3)) < 1e-5) for (let i = 0; i <= n; i++) N.setXYZ(i, 0, 1, 0);
  return g;
}
at.p = new THREE.Vector3();
/** Bends a flat thing (x right as you look at the face, y up, z out) onto the form round (az, phi), o off it. */
function wrap(g, F, az, phi, o) {
  const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { at(F, az + p.getX(i) / (F.f * .9), phi - p.getY(i) / F.h, o + p.getZ(i), v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g;
}
const merge = l => mergeGeometries(l.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));
/** A cord or a strip along the line where(az) -> phi: w half its width along the head, t half its thickness, over the whole round. */
const cord = (F, n, where, o, w, t, k = 10) => cloth(n, k, (az, v, p) => { const a = -v * 2 * PI, c = Math.cos(a), s = Math.sin(a), q = (x, e) => Math.sign(x) * Math.abs(x) ** e; at(F, az, where(az) - q(s, .6) * w / DOWN, o + q(c, .6) * t, p); });

// ---------------------------------------------------------------- wool
/** Height of stockinette at (x, y) in one stitch: two legs of yarn that meet in a V. */
const stitch = (x, y) => { const h = Math.abs(x - .5) * 2, q = y - h * .8 - Math.floor(y - h * .8); return Math.pow(Math.max(0, Math.sin(PI * q)), .55) * Math.pow(Math.max(0, Math.sin(PI * clamp(h, .001, .999))), .5); };
export const stitchNormals = () => once('stitchN', () => {
  const S = 64, d = new Uint8Array(S * S * 4), H = (x, y) => stitch(((x + S) % S + .5) / S, ((y + S) % S + .5) / S), v = new THREE.Vector3();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { v.set((H(x - 1, y) - H(x + 1, y)) * 3.2, (H(x, y - 1) - H(x, y + 1)) * 3.2, 1).normalize(); d.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], (y * S + x) * 4); }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
});
/** cols by rows of stitches, colour(x, y) picks the yarn; row 0 is at the bottom. */
export function woolMap(cols, rows, S, colour) {
  const tile = {}, yarn = c => tile[c] ||= (() => { // one stitch of this yarn, with its shadows
    const k = document.createElement('canvas'); k.width = k.height = S; const g = k.getContext('2d'), im = g.createImageData(S, S), q = new THREE.Color(c).convertLinearToSRGB();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const h = stitch((x + .5) / S, 1 - (y + .5) / S), l = .5 + .56 * h; im.data.set([q.r * 255 * l, q.g * 255 * l, q.b * 255 * l, 255], (y * S + x) * 4); } g.putImageData(im, 0, 0); return k;
  })();
  return canvasTex(cols * S, rows * S, (g, w, h) => {
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) g.drawImage(yarn(colour(x, y)), x * S, h - (y + 1) * S);
    const r = mulberry32(8); for (let i = 0; i < cols * rows / 2; i++) { g.strokeStyle = r() < .5 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.1)'; g.lineWidth = .7; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - .5) * S, y + (r() - .5) * S, x + (r() - .5) * S * 2, y + (r() - .5) * S * 2); g.stroke(); } // stray fibres
  }, true);
}
export const wool = o => new THREE.MeshPhysicalMaterial({ roughness: 1, sheen: .5, sheenRoughness: .6, sheenColor: new THREE.Color('#fff6ea').multiplyScalar(.35), ...o });
/** The auseklis, the eight-pointed star of Latvian mittens. */
export const star = (x, y) => { const p = Math.abs(x), q = Math.abs(y), m = Math.max(p, q), n = Math.min(p, q); return n > 0 && n < m && n <= 8 - m; };
const COLS = 96, ROWS = 36; // of a beanie; the cuff hides the lowest rows
const PATTERNS = {
  star: (x, y) => { const d = y - 19; return Math.abs(d) <= 7 ? star((x % 16) - 8, d) : d === 9 || d === -9 || (d > 10 && d < 13 && (x + d) % 4 < 2); },
  stripes: (x, y) => y % 8 < 3, zigzag: (x, y) => { const z = Math.abs((x % 12) - 6); return [10, 17, 24].some(r => y - r - z >= 0 && y - r - z < 3); }, plain: () => false,
};

function beanie(look, F, key, add, own) {
  const { a, b } = look, lite = !!look.lite, n = lite ? 48 : 96, up = F.h * .16, edge = EDGE.knit, end = az => phiAt(F, edge(az)), CUFF = .043;
  const name = PATTERNS[look.knit] ? look.knit : ['stripes', 'star', 'zigzag'][(look.seed || 0) % 3];
  const body = own(`beanie${a}${b}${name}`, () => { const N = stitchNormals().clone(); N.repeat.set(COLS, ROWS); N.needsUpdate = true; return wool({ map: woolMap(COLS, ROWS, lite ? 8 : 14, (x, y) => PATTERNS[name](x, y) ? b : a), normalMap: N, normalScale: new THREE.Vector2(.9, .9) }); });
  const rib = own(`cuff${b}`, () => { const N = stitchNormals().clone(); N.repeat.set(COLS, 9); N.needsUpdate = true; return wool({ map: woolMap(COLS, 9, lite ? 8 : 14, () => b), normalMap: N, normalScale: new THREE.Vector2(.8, .8) }); });
  const top = (az, phi, p, o = 0) => { at(F, az, phi, .0085 + o, p); const t = clamp(1 - phi / 1.25, 0, 1); p.y += up * t * t; p.z -= .008 * t; return p; }; // a little slack at the top
  add(once('beanie' + key, () => cloth(n, lite ? 16 : 34, (az, v, p) => { const phi = v * (end(az) - .06); top(az, phi, p, (.0012 * Math.sin(az * 5 + phi * 2.2) + .0011 * Math.sin(az * 8 - phi * 3)) * Math.sin(Math.min(phi, HALF)) - .004 * Math.exp(-phi * 9)); })), body);
  // the cuff is folded up: round at both ends, and ribbed, two stitches out and two in
  add(once('cuff' + key, () => cloth(COLS * (lite ? 2 : 4), lite ? 8 : 16, (az, w, p) => {
    const v = 1 - w; // from inside the lower edge, round it, up the outside, round the upper edge
    const s = clamp((v - .2) / .65, 0, 1), low = clamp(1 - v / .2, 0, 1), high = clamp((v - .85) / .15, 0, 1), groove = Math.max(0, Math.cos(az * COLS / 4)) ** .6;
    const fold = Math.cos(low * HALF) * Math.cos(high * HALF); // 0 on the head, 1 outside
    at(F, az, end(az) - CUFF / .092 * s + .045 * Math.sin(low * PI) - .06 * Math.sin(high * HALF), lerp(low > 0 ? -.006 : .007, .0135 + .002 * Math.sin(s * PI), fold) + .0045 * groove * fold, p);
  })), rib);
  add(once(`pom${key}${a}${b}`, () => { // cut yarn, all of it pointing out of the middle
    const r = mulberry32(21), R = .031, N = lite ? 260 : 1100, pos = [], nor = [], col = [], d = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Vector3(), q = new THREE.Vector3(), A = new THREE.Color(a), B = new THREE.Color(b), W = lite ? .0046 : .0025, c = top(0, 0, new THREE.Vector3()).add(new THREE.Vector3(0, R * .72, 0));
    for (let i = 0; i < N; i++) {
      const y = 1 - 2 * (i + .5) / N, w = Math.sqrt(1 - y * y), t = i * 2.39996; d.set(Math.cos(t) * w + (r() - .5) * .3, y + (r() - .5) * .3, Math.sin(t) * w + (r() - .5) * .3).normalize(); s.set(r() - .5, r() - .5, r() - .5).cross(d).normalize(); e.crossVectors(d, s);
      const L = R * (.86 + r() * .24), C = r() < .3 ? A : B, k = [0, 1, 2].map(j => { const f = j / 3 * 2 * PI; return [Math.cos(f) * W, Math.sin(f) * W]; });
      for (let j = 0; j < 3; j++) { const u = k[j], v = k[(j + 1) % 3], P = (l, m, z) => { q.copy(c).addScaledVector(d, l).addScaledVector(s, m[0] * z).addScaledVector(e, m[1] * z); pos.push(q.x, q.y, q.z); q.copy(d).addScaledVector(s, m[0] / W * .45).addScaledVector(e, m[1] / W * .45).normalize(); nor.push(q.x, q.y, q.z); const h = l > R * .6 ? 1 : .22; col.push(C.r * h, C.g * h, C.b * h); };
        P(R * .35, u, .7); P(R * .35, v, .7); P(L, v, 1); P(R * .35, u, .7); P(L, v, 1); P(L, u, 1); P(L, u, 1); P(L, v, 1); P(L + W * .9, u, 0); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  }), once('pomM', () => wool({ vertexColors: true })));
}

// ---------------------------------------------------------------- cap
const SEAMS = [-1.0, 1.0, -2.05, 2.05, PI, -PI]; // a broad front panel for the print, two each side
function cap(look, F, key, add, own) {
  const { a, b } = look, lite = !!look.lite, n = lite ? 40 : 96, end = az => phiAt(F, EDGE.cap(az)), weave = () => tiled(tex.hessian_230.nor, 9, 5);
  const front = az => Math.max(0, Math.cos(az)) ** 2, off = (az, phi) => { let d = 9; for (const s of SEAMS) d = Math.min(d, Math.abs(az - s)); const r = Math.sin(Math.min(phi, HALF)); return .007 + .009 * front(az) * Math.sin(Math.min(phi, HALF) * 2) * .8 - .0016 * Math.exp(-((d * r / .035) ** 2)) + .0012 * Math.sin(az * 7 + phi * 4) * r * (1 - front(az)); }; // the front stands up, the rest is soft
  const crown = own(`cap${a}${b}`, () => new THREE.MeshStandardMaterial({ roughness: .95, normalMap: weave(), normalScale: new THREE.Vector2(.45, .45), map: canvasTex(lite ? 512 : 1024, lite ? 256 : 512, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h); const X = az => (az / (2 * PI) + .5) * w, k = w / 1024;
    for (const s of SEAMS) { g.strokeStyle = 'rgba(0,0,0,.38)'; g.lineWidth = 2.4 * k; g.beginPath(); g.moveTo(X(s), 0); g.lineTo(X(s), h); g.stroke(); for (const d of [-7, 7]) { g.strokeStyle = 'rgba(255,255,255,.32)'; g.lineWidth = 1.5 * k; g.setLineDash([6 * k, 4 * k]); g.beginPath(); g.moveTo(X(s) + d * k, h * .12); g.lineTo(X(s) + d * k, h); g.stroke(); g.setLineDash([]); } }
    for (const y of [.925, .97]) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.4 * k; g.setLineDash([6 * k, 4 * k]); g.beginPath(); g.moveTo(0, h * y); g.lineTo(w, h * y); g.stroke(); g.setLineDash([]); }
    for (const s of [-1.5, 1.5, -2.6, 2.6]) { g.fillStyle = 'rgba(0,0,0,.7)'; g.beginPath(); g.ellipse(X(s), h * .52, 4 * k, 5 * k, 0, 0, 7); g.fill(); g.strokeStyle = b; g.lineWidth = 3 * k; g.stroke(); } // eyelets
    g.fillStyle = b; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${92 * k}px Impact, "Arial Black", sans-serif`; g.save(); g.translate(w / 2, h * .7); g.scale(.86, 1.06); const x = g.measureText('R').width - g.measureText('RIGA').width / 2, i = g.measureText('I').width; g.fillText('RIGA', 0, 0); g.fillRect(x - i * .12, -62 * k, i * 1.24, 9 * k); g.restore(); // RĪGA
    const r = mulberry32(6); for (let i = 0; i < 900; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.045)'; g.fillRect(r() * w, r() * h, 1 + r() * 14 * k, 1 + r() * 2); }
  }) }));
  const peak = own(`peak${b}`, () => new THREE.MeshStandardMaterial({ roughness: .9, normalMap: tiled(tex.hessian_230.nor, 4, 2), normalScale: new THREE.Vector2(.4, .4), map: canvasTex(512, 256, (g, w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; g.setLineDash([7, 5]); for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, h * i / 6.4); g.lineTo(w, h * i / 6.4); g.stroke(); } }) }));
  add(once('cap' + key, () => cloth(n, lite ? 14 : 30, (az, v, p) => at(F, az, v * end(az), off(az, v * end(az)), p))), crown);
  add(once('capband' + key, () => cloth(n, 3, (az, v, p) => at(F, az, end(az) - v * .16, off(az, end(az)) - [.0016, .006, .01, .012][Math.round(v * 3)], p))), own(`band${a}`, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(a).multiplyScalar(.45), roughness: 1, side: THREE.DoubleSide }))); // turned in at the edge
  add(once('peak' + key, () => {
    const N = 32, M = 8, W = 1.02, one = (top) => { const pos = [], uv = [], idx = [], p = new THREE.Vector3(); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const s = i / N * 2 - 1, t = j / M, e = Math.sqrt(Math.max(0, 1 - s * s)); at(F, s * W, end(s * W) - .03, off(s * W, end(s * W)) - .002, p); const l = .074 * Math.pow(e, .8); pos.push(p.x * (1 + .05 * t * e), p.y - t * (.012 + .008 * t) * e - .016 * s * s * t * e - (top ? 0 : .0034), p.z + l * t); uv.push(i / N, t); if (i && j) { const o = j * (N + 1) + i, u = o - N - 1; idx.push(...(top ? [u - 1, o - 1, u, u, o - 1, o] : [u - 1, u, o - 1, u, o, o - 1])); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const T = one(true), B = one(false), rim = [], row = M * (N + 1); for (let i = 0; i <= N; i++) for (const g of [T, B]) rim.push(g.attributes.position.getX(row + i), g.attributes.position.getY(row + i), g.attributes.position.getZ(row + i));
    const E = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); E.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3)); E.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * 4).fill(.99), 2)); E.setIndex(ix); E.computeVertexNormals(); return merge([T, B, E]);
  }), peak);
  add(once('capbtn' + key, () => { const p = at(F, 0, 0, off(0, 0)); return new THREE.SphereGeometry(.0085, 16, 10).scale(1, .6, 1).translate(p.x, p.y + .001, p.z); }), peak);
}

// ---------------------------------------------------------------- helmet
const SHELL = .019, FAR = 2.45; // how thick; the phi at the rim of its map
const shell = phi => SHELL - .005 * smooth(phi - HALF, .1, .7);
function helmet(look, form, key, add, own, m) {
  const F = { ...form, ear: form.ear * .55 }; // the ears are in the padding
  const { a, b } = look, lite = !!look.lite, n = lite ? 56 : 128, end = az => phiAt(F, EDGE.helmet(az)), W = 1024;
  const paint = own(`helmet${a}${b}`, () => new THREE.MeshPhysicalMaterial({ roughness: .32, clearcoat: 1, clearcoatRoughness: .08, map: canvasTex(W, W, (g, w, h) => {
    g.fillStyle = b; g.fillRect(0, 0, w, h);
    // the map is the shell seen from above and spread out: the crown in the middle, phi outwards
    const to = (az, phi) => [W / 2 + Math.sin(az) * phi / FAR * W / 2, W / 2 - Math.cos(az) * phi / FAR * W / 2], fill = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.fill(); };
    const run = x => { const p = [], one = (phi, back) => { const az = Math.asin(clamp(x / ((F.a + SHELL) * Math.sin(Math.min(phi, HALF))), -1, 1)); p.push(to(back ? PI - az : az, phi)); }, lo = Math.asin(Math.min(1, Math.abs(x) / (F.a + SHELL))) + 1e-4; for (let i = 60; i >= 0; i--) one(lerp(lo, FAR, i / 60), false); for (let i = 0; i <= 60; i++) one(lerp(lo, FAR, i / 60), true); return p; }; // x metres beside the middle, from brow to nape
    fill([...run(-.017), ...run(.017).reverse()], a); for (const d of [-1, 1]) fill([...run(d * .0215), ...run(d * .025).reverse()], a);
    const round = up => Array.from({ length: 181 }, (_, i) => { const az = i / 90 * PI; return to(az, end(az > PI ? az - 2 * PI : az) - up); }); fill([...round(.13), ...round(.075).reverse()], a);
    const r = mulberry32((look.seed || 1) * 7); for (let i = 0; i < 70; i++) { g.save(); g.translate(r() * w, r() * h); g.rotate((r() - .5) * 2); g.fillStyle = r() < .6 ? 'rgba(70,60,48,.22)' : 'rgba(255,255,255,.25)'; g.fillRect(0, 0, 2 + r() * 13, .8 + r()); g.restore(); }
  }) }));
  add(once('shell' + key, () => cloth(n, lite ? 18 : 40, (az, v, p) => at(F, az, v * end(az), shell(v * end(az)), p), (az, v) => [.5 + Math.sin(az) * v * end(az) / FAR / 2, .5 + Math.cos(az) * v * end(az) / FAR / 2])), paint);
  // rubber round the edge, over the end of the shell; the padding starts inside it
  add(once('rubber' + key, () => cord(F, n, end, SHELL - .0095, .0042, .0072)), once('rubberM', () => new THREE.MeshStandardMaterial({ color: '#17161a', roughness: .7 })));
  add(once('padding' + key, () => cloth(n, 6, (az, v, p) => at(F, az, end(az) - v * .55, SHELL - .012 - .010 * Math.sin(Math.min(1, v * 2.4) * HALF), p))), once('paddingM', () => new THREE.MeshStandardMaterial({ color: '#4b4038', roughness: 1, side: THREE.DoubleSide, normalMap: tiled(tex.hessian_230.nor, 10, 2) })));
  // goggles pushed up: the strap lies on the shell all the way round
  const strap = az => phiAt(F, lerp(.056, .012, smooth(Math.abs(az), .35, 2.6)), SHELL), P0 = strap(0);
  const leather = once('leatherM', () => new THREE.MeshStandardMaterial({ color: '#2a1d15', roughness: .62 }));
  add(once('gstrap' + key, () => cord(F, n, strap, SHELL + .0014, .0085, .0016, 12)), once('elasticM', () => new THREE.MeshStandardMaterial({ roughness: .95, map: canvasTex(16, 64, (g, w, h) => { g.fillStyle = '#26231f'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a443c'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2); }, true) })));
  const at2 = (g, s, z = 0) => wrap(g.translate(s * .031, 0, z), F, 0, P0, SHELL), T = (R, r, s, z) => at2(new THREE.TorusGeometry(R, r, lite ? 8 : 12, lite ? 20 : 36).scale(1.08, .9, 1), s, z), seg = lite ? 20 : 36;
  add(once('gpad' + key, () => merge([...[-1, 1].map(s => at2(new THREE.CylinderGeometry(.0255, .029, .009, seg, 3).rotateX(HALF).scale(1.08, .9, 1), s, .0045)), wrap(new THREE.BoxGeometry(.02, .013, .009, 4, 2, 2), F, 0, P0, SHELL + .0045)])), leather);
  add(once('gframe' + key, () => merge([...[-1, 1].map(s => T(.0232, .0033, s, .0105)), wrap(new THREE.CapsuleGeometry(.0026, .012, 4, 10).rotateZ(HALF), F, 0, P0, SHELL + .012)])), m.steel);
  add(once('glens' + key, () => merge([-1, 1].map(s => at2(new THREE.SphereGeometry(1, seg, 10, 0, 2 * PI, 0, HALF).rotateX(HALF).scale(.0245, .0204, .0045), s, .0095)))), once('lensM', () => new THREE.MeshPhysicalMaterial({ color: '#2b2115', roughness: .06, metalness: .35, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.6 })));
}

// ---------------------------------------------------------------- the fur hat with ear flaps
function ushanka(look, F, key, add, own) {
  const { a, b } = look, lite = !!look.lite, n = lite ? 40 : 88, end = az => phiAt(F, EDGE.ushanka(az)), fur = once('ushankaFur', () => furMaterial('#7a5a40', [230, 26])), layers = lite ? 7 : 16;
  const cover = own(`ushanka${a}`, () => new THREE.MeshStandardMaterial({ color: a, roughness: .85, side: THREE.DoubleSide, normalMap: tiled(tex.hessian_230.nor, 9, 5), normalScale: new THREE.Vector2(.35, .35) }));
  add(once('ushanka' + key, () => cloth(n, lite ? 14 : 28, (az, v, p) => { const phi = v * end(az), seam = Math.min(Math.abs(Math.sin(az)), Math.abs(Math.cos(az))) * Math.sin(Math.min(phi, HALF)); at(F, az, phi, .016 - .003 * Math.exp(-((seam / .05) ** 2)), p); p.y += .012 * (1 - v) ** 2; })), cover);
  // a roll of fur all round, high on the brow
  add(once('ushankaRoll' + key, () => grow(cord(F, n, az => end(az) - .24 - .10 * smooth(Math.cos(az), .3, 1), .017, .021 + .0, .0085, lite ? 8 : 14), .0125, layers)), fur);
  // the flaps, down over the ears, and the strings that would tie them up
  const flap = s => cloth(lite ? 18 : 34, lite ? 6 : 12, (t, v, p) => { // an oval cushion laid on the side of the head
    const e = Math.sin(t) , c = Math.cos(t), r = Math.sin(v * PI), front = Math.cos(v * PI), az = s * (1.62 - e * r * .42), y = -.052 - c * r * .047 - .0; at(F, az, phiAt(F, 0, 0, y), .011 + front * .0065, p); if (y < -.05) p.x -= s * (-.05 - y) * .16; });
  add(once('ushankaFlaps' + key, () => merge([flap(1), flap(-1)].map(g => { const q = g.toNonIndexed(); return q; }))), cover); add(once('ushankaFlapFur' + key, () => grow(merge([flap(1), flap(-1)]), .0125, layers)), once('ushankaFlapM', () => furMaterial('#7a5a40', [90, 60])));
  add(once('ushankaStrings' + key, () => merge([1, -1].map(s => { const o = at(F, s * 1.62, phiAt(F, 0, 0, -.1), .006); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([o, o.clone().add(new THREE.Vector3(s * .004, -.03, .006)), o.clone().add(new THREE.Vector3(-s * .004, -.062, .002))]), 8, .0017, 6); }))), own(`string${b}`, () => new THREE.MeshStandardMaterial({ color: b, roughness: 1 })));
}

/** Puts look.hat on a head: `head` is a group at the middle of the skull. mine(x) hands x to the kid, to go when the kid goes; those beside the road share. */
export function headgear(look, head, { m, mine, form = 'real' }) {
  const hat = look.hat || 'helmet', F = FORMS[form], key = form + (look.lite ? 'lite' : ''); if (hat === 'none') return;
  const own = (k, f) => look.lite ? once('m' + k, f) : mine(f()), add = (g, mat) => { if (mat !== m.steel) mat.shadowSide = THREE.DoubleSide; /* cast from the outside too: from the inside alone, light gets in between a brim and the brow */ const o = new THREE.Mesh(g, mat); o.name = 'hat'; o.castShadow = o.receiveShadow = true; head.add(o); return o; };
  ({ helmet, cap, knit: beanie, ushanka })[hat](look, F, key, add, own, m);
}

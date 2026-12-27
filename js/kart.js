// The plywood kart and the kids: modelled in code, posed with two-bone IK.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kartStats, clamp, lerp, mulberry32 } from './sim.js';
import { tex, canvasTex, tiled, pbr } from './assets.js';
import { makeDriver, hasDriver, buildOf } from './driver.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = Math.random;
let M;
export function materials() {
  if (M) return M;
  const std = o => new THREE.MeshStandardMaterial(o);
  M = {
    steel: std({ color: 0xd4d8dc, metalness: 1, roughness: .2 }),
    dark: std({ color: 0x15130f, metalness: .6, roughness: .55 }),
    iron: std({ color: 0x3a3d40, metalness: .85, roughness: .5 }),
    ply: pbr('plywood', 2, 2, { color: 0xffe2b8 }),
    plyEdge: std({ roughness: .85, map: canvasTex(64, 64, (g, w, h) => { for (let y = 0; y < h; y += 8) { g.fillStyle = y % 16 ? '#c79a62' : '#8f6233'; g.fillRect(0, y, w, 8); g.fillStyle = 'rgba(60,35,12,.45)'; g.fillRect(0, y, w, 1.5); } }, true) }),
    beam: pbr('weathered_brown_planks', .4, .4, { color: 0xffe0bd }),
    rope: std({ roughness: 1, map: canvasTex(32, 32, (g, w, h) => { g.fillStyle = '#c9b27c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7d6638'; g.lineWidth = 5; for (let i = -32; i < 64; i += 16) { g.beginPath(); g.moveTo(i, 32); g.lineTo(i + 32, 0); g.stroke(); } }, true) }),
    hessian: pbr('hessian_230', 2, 2, { side: THREE.DoubleSide }),
    denim: std({ map: tiled(tex.denim_fabric.diff, 3), normalMap: tiled(tex.denim_fabric.nor, 3), roughness: .95 }),
    jeans: [0x9fb0d0, 0xe6ecf4, 0x5a5f70, 0xc2ab8c].map(color => std({ map: tiled(tex.denim_fabric.diff, 3), normalMap: tiled(tex.denim_fabric.nor, 3), color, roughness: .95, side: THREE.DoubleSide })), // indigo, washed, black, brown
    brick: pbr('red_brick_03', .5, .12),
    organic: std({ vertexColors: true, roughness: .58, envMapIntensity: 1.5 }),
    cloth: null,
  };
  M.shared = new Set(Object.values(M).filter(Boolean)); return M;
}

const cache = {};
const once = (k, f) => cache[k] ||= f();
export function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); return m;
}
const T4 = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : s));
/** Bevelled box: sharp cubes are what makes things look computer-made. */
export function rbox(w, h, d, b = .006) {
  return once(`rb${w},${h},${d},${b}`, () => {
    const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -d / 2 + b); return g;
  });
}
export const cyl = (a, b, h, n = 16) => once(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
function paint(g, color) { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const flat = g => g.index ? g.toNonIndexed() : g;
const merge = list => mergeGeometries(list.map(flat));

/** Smooth body through elliptical rings: [y, rx, rz, z offset]. */
function loft(rings, seg = 20) {
  if (rings[0][0] > rings.at(-1)[0]) rings = rings.slice().reverse(); // keep faces pointing outwards
  const pos = [], uv = [], idx = [], n = rings.length;
  rings.forEach(([y, rx, rz, z = 0], i) => { for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz + z); uv.push(j / seg, i / (n - 1)); if (i && j) { const o = i * (seg + 1) + j; idx.push(o - seg - 2, o - seg - 1, o - 1, o - 1, o - seg - 1, o); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * (seg + 1), b = a + seg, v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
const ease = (rings, k = 3) => { const c = rings.map(r => [r[0], r[1], r[2], r[3] || 0]), out = [], f = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); for (let i = 0; i < c.length - 1; i++) for (let j = 0; j < k; j++) out.push([0, 1, 2, 3].map(q => { const v = f(c[Math.max(0, i - 1)][q], c[i][q], c[i + 1][q], c[Math.min(c.length - 1, i + 2)][q], j / k); return q === 1 || q === 2 ? Math.max(.0005, v) : v; })); out.push(c.at(-1)); return out; };

// ---------------------------------------------------------------- the kid
const SHIN = .40, THIGH = .40, UARM = .235, FARM = .235;
const SKIN = ['#e8b48f', '#dfa780', '#f0c3a2'], HAIR = ['#6b4423', '#c69a55', '#2e2018', '#a8763a', '#d9b36c', '#8a3d1c'];

/** Hairstyles of the modelled kids. */
export const CUTS = { crew: 'Short', curls: 'Curls', bowl: 'Bowl cut', bob: 'Bob', long: 'Long', tail: 'Ponytail', braid: 'Braids' };
function headGeometry(skin, hair, cut, girl) {
  const g = new THREE.SphereGeometry(.1, 36, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = clamp(z / .1, 0, 1), low = clamp(-y / .1, 0, 1), b = (cx, cy, sx, sy, a) => a * Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2)) * (z > 0 ? 1 : 0);
    x *= .9 - low * .2; z *= 1.03 - low * .04; y *= 1.13;                     // skull, cheeks, chin
    z += b(0, -.022, .013, .022, .017) + b(0, -.034, .016, .01, .008) + b(0, .03, .06, .014, .004) - b(.036, .006, .02, .014, .007) - b(-.036, .006, .02, .014, .007) + b(0, -.066, .02, .012, .004) + b(.045, -.035, .025, .025, .005) + b(-.045, -.035, .025, .025, .005) + f * 0;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); paint(g, skin);
  { const c = g.attributes.color, r = new THREE.Color('#d9705c'), l = new THREE.Color('#b9574c'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (z < .03) continue; const k = Math.max(Math.exp(-(((Math.abs(x) - .05) / .02) ** 2) - (((y + .035) / .018) ** 2)) * .45, Math.exp(-((x / .024) ** 2) - (((y + .058 - x * x * 9) / .006) ** 2)) * .95), q = k > .5 ? l : r; c.setXYZ(i, lerp(c.getX(i), q.r, k), lerp(c.getY(i), q.g, k), lerp(c.getZ(i), q.b, k)); } }
  const parts = [g];
  for (const s of [-1, 1]) {
    parts.push(paint(T4(new THREE.SphereGeometry(.0185, 16, 12), s * .034, .006, .077, 0, 0, 0, V(1.1, .85, .7)), '#f4f1ea'));
    parts.push(paint(T4(new THREE.SphereGeometry(.0105, 14, 10), s * .033, .005, .0865, 0, 0, 0, V(1, 1, .5)), '#3c5f7a'));
    parts.push(paint(T4(new THREE.SphereGeometry(.0058, 10, 8), s * .033, .005, .0903, 0, 0, 0, V(1, 1, .5)), '#0b0b0b'));
    parts.push(paint(T4(new THREE.CapsuleGeometry(.0032, .024, 3, 6), s * .035, .03, .0895, 0, s * .35, Math.PI / 2 - s * .12), hair));
    parts.push(paint(T4(new THREE.SphereGeometry(.021, 10, 8), s * .092, -.004, -.004, 0, s * .3, 0, V(.42, 1.1, .8)), skin));
  }
  // hair: a slightly bigger, uneven shell that leaves the face open
  const h = new THREE.SphereGeometry(.108, 40, 26), hp = h.attributes.position, r = mulberry32(4);
  for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), an = Math.atan2(x, z), line = .045 + .02 * Math.sin(an * 7) * Math.max(0, z / .1), face = z > .0 ? clamp((line - y) / .02, 0, 1) * clamp((z - .005) / .03, 0, 1) : clamp(((z > -.035 ? -.012 : -.055) - y) / .02, 0, 1), s = lerp(1 + .035 * Math.sin(an * 23 + y * 40) * r(), .82, face); hp.setXYZ(i, x * .93 * s, y * 1.13 * s + .004, z * 1.02 * s - .004); }
  h.computeVertexNormals(); parts.push(paint(h, hair));
  if (girl) for (const s of [-1, 1]) parts.push(paint(T4(new THREE.CapsuleGeometry(.0016, .026, 3, 6), s * .036, .0185, .0905, 0, s * .35, Math.PI / 2 - s * .1), '#2a1c14')); // lashes
  const lock = (x, y, z, rx, ry, rz) => parts.push(paint(T4(new THREE.SphereGeometry(1, 12, 10), x, y, z, 0, 0, 0, V(rx, ry, rz)), hair));
  if (cut === 'curls') { const q = mulberry32(9); for (let i = 0; i < 90; i++) { const u = (i + .5) / 90 * 1.15, t = i * 2.4, e = Math.sqrt(Math.max(0, 1 - (1 - u) ** 2)), x = Math.sin(t) * e, y = 1 - u, z = Math.cos(t) * e; if (z > .2 && y < .5) continue; lock(x * .104, y * .122 + .006, z * .108 - .008, .021 + q() * .006, .019 + q() * .006, .021 + q() * .006); } }
  if (cut === 'bowl') for (let i = 0; i < 28; i++) { const t = i / 28 * 6.283, z = Math.cos(t); lock(Math.sin(t) * .096, z > .3 ? .048 : .012, z * .101 - .003, .017, z > .3 ? .024 : .042, .017); }
  if (cut === 'bob' || cut === 'long') for (let i = 0; i < 19; i++) { const t = .95 + i / 18 * 4.383, z = Math.cos(t), low = cut === 'long' ? .125 - .025 * z : .072; lock(Math.sin(t) * .1, .03 - low * .75, z * .092 - .016, .02, low, .022); }
  if (cut === 'tail') { lock(0, .035, -.118, .024, .022, .024); for (let i = 0; i < 7; i++) lock(0, .02 - i * .026, -.138 - Math.sin(i * .5) * .012, .026 - i * .0024, .026, .024 - i * .002); }
  if (cut === 'braid') for (const s of [-1, 1]) for (let i = 0; i < 6; i++) parts.push(paint(T4(new THREE.SphereGeometry(.019 - i * .0014, 10, 8), s * (.085 + i * .006), -.05 - i * .024, -.045 + i * .004), i === 5 ? '#c8102e' : hair));
  parts.push(paint(T4(new THREE.CylinderGeometry(.043, .05, .09, 16), 0, -.125, -.012), skin));
  return merge(parts);
}
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

function shirtTexture(a, b, num) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = b; g.fillRect(0, h * .36, w, 34); g.fillRect(0, h * .36 + 50, w, 12); g.fillRect(0, 0, w, 12); g.fillRect(0, h - 28, w, 26);
    if (num != null) { g.fillStyle = '#f1ebdc'; g.fillRect(w / 2 - 62, h * .3, 124, 128); g.fillStyle = '#161616'; g.font = '900 96px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, w / 2, h * .3 + 68); }
    for (let i = 0; i < 1400; i++) { g.fillStyle = R() < .5 ? 'rgba(0,0,0,.035)' : 'rgba(255,255,255,.03)'; g.fillRect(R() * w, R() * h, 2, 10 + R() * 50); }
  });
}

function glasses(head, m) { // thin wire frames, from the chemist on Brīvības iela
  for (const s of [-1, 1]) { mesh(once('spectacles', () => new THREE.TorusGeometry(.0215, .0016, 6, 28)), m.dark, s * .031, GLASSES_Y, .108, head).rotation.y = s * .12; const a = mesh(once('temple', () => new THREE.CylinderGeometry(.0013, .0013, .1, 5).rotateX(Math.PI / 2)), m.dark, s * .063, GLASSES_Y + .004, .055, head); a.rotation.y = s * -.2; }
  mesh(once('bridge', () => new THREE.CylinderGeometry(.0014, .0014, .02, 5).rotateZ(Math.PI / 2)), m.dark, 0, GLASSES_Y + .004, .111, head);
}
const GLASSES_Y = -.034;
function headgear(look, head, { m, mine, knit, sleeve, trim }) {
  const hat = look.hat || 'helmet';
  if (hat === 'helmet') { // open-face scooter helmet with goggles pushed up
    const g = once('helmet', () => { const s = new THREE.SphereGeometry(.128, 40, 24, 0, Math.PI * 2, 0, Math.PI * .62), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i), open = clamp((z - .02) / .06, 0, 1) * clamp((.05 - y) / .05, 0, 1); p.setXYZ(i, p.getX(i) * .97, lerp(y, .048, open), z * 1.04 - .006 - open * .004); } s.computeVertexNormals(); return s; });
    const hm = mine(new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .35, clearcoat: 1, clearcoatRoughness: .12, map: canvasTex(512, 256, (c, w, h) => { c.fillStyle = look.b; c.fillRect(0, 0, w, h); c.fillStyle = look.a; for (const u of [.25, .75]) { c.fillRect(w * u - 24, 0, 48, h); } c.fillRect(0, h * .84, w, 14); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(60,50,40,.18)'; c.fillRect(R() * w, R() * h, 2 + R() * 10, 1 + R()); } }) }));
    mesh(g, hm, 0, .012, 0, head);
    mesh(once('rim', () => T4(T4(new THREE.TorusGeometry(.119, .006, 8, 40, Math.PI * 1.06), 0, 0, 0, 0, 0, Math.PI / 2 - Math.PI * .53), 0, 0, 0, -Math.PI / 2, 0, 0)), m.dark, 0, -.028, -.004, head);
    mesh(once('goggles', () => merge([...[-1, 1].map(s => T4(new THREE.TorusGeometry(.026, .007, 8, 20), s * .034, .072, .117, -.45, s * .32, 0)), T4(new THREE.TorusGeometry(.133, .007, 6, 40), 0, .058, -.004, Math.PI / 2 - .12, 0, 0, V(.97, 1.02, 1))])), m.dark, 0, 0, 0, head);
    const lens = mesh(once('lens', () => merge([-1, 1].map(s => T4(new THREE.SphereGeometry(.025, 16, 10), s * .034, .072, .116, -.45, s * .32, 0, V(1, 1, .35))))), m.steel, 0, 0, 0, head); lens.castShadow = false;
  } else if (hat === 'cap') {
    mesh(once('capdome', () => T4(new THREE.SphereGeometry(.118, 32, 14, 0, Math.PI * 2, 0, Math.PI * .47), 0, .03, -.004, -.06, 0, 0, V(.96, .95, 1.04))), sleeve, 0, 0, 0, head);
    mesh(once('capbrim', () => { const g = new THREE.CylinderGeometry(.092, .092, .007, 28, 1, false, -Math.PI / 2, Math.PI); g.scale(1, 1, .95); return T4(g, 0, .04, .075, .14); }), trim, 0, 0, 0, head);
    mesh(once('capbtn', () => new THREE.SphereGeometry(.011, 10, 8)), trim, 0, .141, -.004, head);
  } else if (hat === 'knit') {
    const km = mine(new THREE.MeshStandardMaterial({ ...knit, map: canvasTex(8, 128, (c, w, h) => { for (let y = 0; y < h; y += 16) { c.fillStyle = (y / 16) % 2 ? look.a : look.b; c.fillRect(0, y, w, 16); } }) }));
    mesh(once('knit', () => T4(new THREE.SphereGeometry(.122, 32, 16, 0, Math.PI * 2, 0, Math.PI * .5), 0, .022, -.004, -.08, 0, 0, V(.97, 1.05, 1.03))), km, 0, 0, 0, head);
    mesh(once('brimroll', () => T4(new THREE.TorusGeometry(.115, .014, 10, 36), 0, .028, -.003, Math.PI / 2 - .08, 0, 0)), trim, 0, 0, 0, head);
    mesh(once('pom', () => { const g = new THREE.IcosahedronGeometry(.034, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = .85 + .3 * Math.abs(Math.sin(i * 12.9)); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } g.computeVertexNormals(); return g; }), trim, 0, .165, -.012, head);
  }
}

/** Stockinette knitting, one stitch per cell: colour(column, row) picks the yarn. */
function knitTexture(cols, rows, w, h, colour, repeat) {
  return canvasTex(w, h, g => {
    const cw = w / cols, ch = h / rows; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const X = x * cw, Y = h - (y + 1) * ch; g.fillStyle = colour(x, y); g.fillRect(X, Y, cw + .5, ch + .5);
      g.fillStyle = `rgba(0,0,0,${.2 + R() * .1})`; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + cw * .5, Y + ch * .75); g.lineTo(X + cw, Y); g.lineTo(X + cw, Y + ch * .22); g.lineTo(X + cw * .5, Y + ch); g.lineTo(X, Y + ch * .22); g.fill(); // the V between stitches
      g.fillStyle = `rgba(255,255,255,${.05 + R() * .07})`; g.fillRect(X + cw * .12, Y + ch * .3, cw * .25, ch * .5); g.fillRect(X + cw * .62, Y + ch * .3, cw * .25, ch * .5);
    }
  }, repeat);
}
// Sweater patterns: 128 stitches round, 92 rows from hem to collar. The star is the auseklis from Latvian mittens.
const star = (x, y) => { const p = Math.abs(x), q = Math.abs(y), m = Math.max(p, q), n = Math.min(p, q); return n > 0 && n < m && n <= 8 - m; };
const KNITS = {
  star: (x, y) => { const c = (x % 16) - 8, d = y - 62; if (Math.abs(d) <= 7) return star(c, d); const e = Math.abs(d); return e === 10 || e === 15 || (e > 10 && e < 15 && (x + (e - 11)) % 4 < 2); },
  stripes: (x, y) => (y > 48 && y < 56) || (y > 59 && y < 62) || (y > 42 && y < 45),
  zigzag: (x, y) => { const z = Math.abs((x % 16) - 8); return [36, 52, 68].some(r => y - r - z >= 0 && y - r - z < 3); },
  plain: () => false,
};
const knitBody = (a, b, name, px) => knitTexture(128, 92, px, px * .72 | 0, (x, y) => (y < 7 || y > 88 ? x % 2 && name === 'plain' : KNITS[name](x, y)) ? b : a, true);
const knitTile = a => knitTexture(10, 15, 120, 120, () => a, true);
const plaid = (g, X, Y, w, a, b) => { // one repeat of the check
  g.save(); g.translate(X, Y); g.scale(w / 256, w / 256); g.fillStyle = a; g.fillRect(0, 0, 256, 256); const band = (at, size, c, al) => { g.globalAlpha = al; g.fillStyle = c; g.fillRect(at, 0, size, 256); g.fillRect(0, at, 256, size); };
  band(0, 74, '#14110f', .42); band(92, 14, '#14110f', .3); band(118, 7, b, .75); band(196, 7, b, .75); band(32, 5, b, .5); g.restore();
};
const plaidTile = (a, b) => { const t = canvasTex(256, 256, g => plaid(g, 0, 0, 256, a, b), true); t.repeat.setScalar(.65); return t; };
/** The body of a flannel shirt: eight checks round, with the button strip up the front (the texture's side edges) and a chest pocket. */
const plaidBody = (a, b, px) => canvasTex(px, px / 2, (g, w, h) => {
  const s = w / 1024; for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) plaid(g, x * w / 8, y * h / 4, w / 8, a, b); g.scale(s, s);
  for (const x of [0, 1024]) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x - 17, 0, 34, 512); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x + (x ? -18 : 16), 0, 2, 512); for (let y = 60; y < 500; y += 66) { g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(x, y + 1.5, 7, 0, 7); g.fill(); g.fillStyle = '#e9e2d0'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } }
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(62, 150, 84, 92); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2; g.strokeRect(62, 150, 84, 92); g.strokeRect(62, 150, 84, 16);
}, true);

/** look: {a, b, num, hat, seed, girl, driver, top, knit}. Origin at the hips; `pose` places hands and feet in the kid's own space. */
export function makeKid(look) {
  const m = materials(), rnd = mulberry32((look.seed || 1) * 331), skin = SKIN[rnd() * 3 | 0], hair = look.hair || HAIR[rnd() * HAIR.length | 0], cut = CUTS[look.cut] ? look.cut : look.girl ? 'braid' : 'crew', own = [];
  const mine = x => (own.push(x), x), root = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group();
  root.add(torso); head.position.set(0, .505, -.005); torso.add(head);
  const knit = { normalMap: tiled(tex.hessian_230.nor, 5, 5), normalScale: new THREE.Vector2(.35, .35), roughness: .95 };
  const shirt = mine(new THREE.MeshStandardMaterial({ map: shirtTexture(look.a, look.b, look.num), ...knit })), sleeve = mine(new THREE.MeshStandardMaterial({ color: look.a, ...knit }));
  const trim = mine(new THREE.MeshPhysicalMaterial({ color: look.b, roughness: .38, clearcoat: .6, clearcoatRoughness: .25 }));
  let body = shirt, arm = sleeve, cuff = null;
  if (look.driver) {
    shirt.side = THREE.DoubleSide;
    // fabrics; people beside the road share theirs
    const cloth = (key, make, o) => look.lite ? once('cloth' + key, () => fabric(make(), o)) : mine(fabric(make(), o)), fabric = (map, o) => new THREE.MeshStandardMaterial({ map, roughness: .95, side: THREE.DoubleSide, ...o }), { a, b } = look, kn = look.knit || 'star';
    const wear = look.top === 'knit' ? { knit: cloth(`knit${a}${b}${kn}`, () => knitBody(a, b, kn, look.lite ? 512 : 1024)), knitSleeves: cloth('sleeve' + a, () => knitTile(a)) }
      : look.top === 'flannel' ? { knit: cloth(`plaid${a}${b}`, () => plaidBody(a, b, look.lite ? 512 : 1024)), knitSleeves: cloth(`tile${a}${b}`, () => plaidTile(a, b)), collar: cloth(`tile${a}${b}`, () => plaidTile(a, b)) } : {};
    const d = makeDriver(look, { shirt, denim: m.jeans[look.driver === true ? 0 : (look.seed || 0) % 4], ...wear }, (h, size) => { h.scale.setScalar(1.04 * size); if (look.glasses) glasses(h, m); headgear(look, h, { m, mine, knit, sleeve, trim }); });
    if (d) return { ...d, dispose() { d.dispose(); for (const x of own) { x.map?.dispose(); x.normalMap?.dispose(); x.dispose(); } } };
  }
  if (look.top === 'knit' || look.top === 'flannel') { // the same cloth on the modelled kid
    const kn = look.knit || 'star', check = () => { const t = plaidTile(look.a, look.b); t.repeat.set(2, 1.5); return t; }, cloth = map => mine(new THREE.MeshStandardMaterial({ map, ...knit }));
    body = cloth(look.top === 'knit' ? knitBody(look.a, look.b, kn, 1024) : plaidBody(look.a, look.b, 1024)); arm = cuff = cloth(look.top === 'knit' ? knitTile(look.a) : check());
  }
  mesh(once('torso', () => loft(ease([[-.05, .0005, .0005], [-.045, .10, .08], [.02, .125, .092], [.12, .118, .083, .006], [.22, .135, .09, .008], [.30, .148, .086, .002], [.345, .125, .07, -.004], [.375, .068, .054, -.006], [.392, .05, .046, -.006], [.388, .001, .001, -.006]]), 28)), body, 0, 0, 0, torso);
  mesh(once('pelvis', () => loft(ease([[-.085, .0005, .0005], [-.08, .1, .085], [-.02, .132, .1], [.035, .126, .094], [.045, .12, .088], [.046, .001, .001]]), 24)), m.denim, 0, 0, 0, root);
  mesh(once(`head${skin}${hair}${cut}${!!look.girl}`, () => headGeometry(skin, hair, cut, look.girl)), m.organic, 0, 0, 0, head);
  headgear(look, head, { m, mine, knit, sleeve, trim });
  // limbs, each bone modelled along -Y from its joint
  const upper = once('uarm', () => loft(ease([[.03, .0005, .0005], [.025, .036, .036], [-.02, .05, .05], [-.09, .047, .047], [-.15, .052, .052], [-.152, .036, .036], [-.14, .002, .002]]), 16));
  const elbow = once(`elbow${skin}`, () => paint(loft(ease([[-.11, .0005, .0005], [-.12, .034, .034], [-.2, .031, .031], [-UARM, .029, .029], [-UARM - .028, .0005, .0005]]), 14), skin));
  const fore = once(`fore${skin}`, () => merge([paint(loft(ease([[.028, .0005, .0005], [0, .029, .029], [-.06, .031, .029], [-.15, .024, .021], [-.195, .02, .017], [-.205, .001, .001]]), 14), skin),
    paint(T4(new THREE.SphereGeometry(.028, 14, 10), 0, -.225, .004, 0, 0, 0, V(.85, 1.1, .75)), skin), ...[0, 1, 2, 3].map(i => paint(T4(new THREE.CapsuleGeometry(.0078, .022, 3, 8), -.017 + i * .0115, -.243, .018, 1.35), skin)), paint(T4(new THREE.CapsuleGeometry(.0085, .02, 3, 8), .022, -.222, .02, .8, 0, .5), skin)]));
  const thigh = once('thigh', () => loft(ease([[.05, .0005, .0005], [.04, .055, .06], [-.06, .073, .075], [-.2, .066, .067], [-.3, .064, .066], [-.302, .05, .05], [-.295, .002, .002]]), 18));
  const knee = once(`knee${skin}`, () => paint(loft(ease([[-.26, .0005, .0005], [-.27, .046, .046], [-.34, .044, .045], [-THIGH, .043, .046, .004], [-THIGH - .035, .03, .03], [-THIGH - .045, .0005, .0005]]), 14), skin));
  const sock = rnd() < .5 ? '#ece8dd' : look.b, shoe = ['#27406b', '#8c1d1d', '#23231f'][rnd() * 3 | 0];
  const shin = once(`shin${skin}${sock}${shoe}`, () => merge([
    paint(loft(ease([[.03, .0005, .0005], [0, .044, .046], [-.1, .044, .05, -.008], [-.2, .036, .04, -.006], [-.29, .028, .029], [-.35, .027, .029], [-.36, .001, .001]]), 16), skin),
    paint(loft(ease([[-.245, .034, .036, -.002], [-.255, .0385, .04, -.002], [-.3, .033, .034], [-.37, .033, .036], [-.372, .001, .001]]), 14), sock),
    ...(() => { // canvas gym shoes ("ķedas") with white rubber toes
      const s = new THREE.SphereGeometry(.05, 22, 14), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); p.setXYZ(i, p.getX(i) * (.82 + z * 1.6), Math.max(y, -.022) * (z > 0 ? .85 : 1.15), z * 2.15); } s.computeVertexNormals();
      return [paint(T4(s, 0, -.385, .042), shoe), paint(T4(new THREE.CylinderGeometry(.046, .047, .018, 24), 0, -.411, .046, 0, 0, 0, V(.95, 1, 2.3)), '#e9e5da'), paint(T4(new THREE.SphereGeometry(.036, 14, 10), 0, -.39, .118, 0, 0, 0, V(1.12, .62, .95)), '#e9e5da'), ...[0, 1, 2].map(i => paint(T4(new THREE.CapsuleGeometry(.0035, .035, 2, 5), 0, -.349 - i * .008, .045 + i * .022, 0, 0, Math.PI / 2), '#f4f2ec'))];
    })()]));
  const wrap = cuff && once('longsleeve', () => loft(ease([[.03, .0005, .0005], [.026, .037, .037], [-.05, .038, .037], [-.17, .032, .03], [-.195, .034, .031], [-.197, .024, .022]]), 16));
  const bone = (parent, parts) => { const g = new THREE.Group(); g.name = parts[0][0] === thigh || parts[0][0] === shin ? 'leg' : 'arm'; parent.add(g); for (const [geo, mat] of parts) mesh(geo, mat, 0, 0, 0, g); return g; };
  const limbs = {
    aL: [bone(root, [[upper, arm], cuff ? [once('elbowsleeve', () => loft(ease([[-.11, .0005, .0005], [-.12, .042, .042], [-.2, .039, .039], [-UARM, .037, .037], [-UARM - .028, .0005, .0005]]), 14)), cuff] : [elbow, m.organic]]), bone(root, [[fore, m.organic], ...(cuff ? [[wrap, cuff]] : [])])], aR: [bone(root, [[upper, arm], cuff ? [once('elbowsleeve', () => loft(ease([[-.11, .0005, .0005], [-.12, .042, .042], [-.2, .039, .039], [-UARM, .037, .037], [-UARM - .028, .0005, .0005]]), 14)), cuff] : [elbow, m.organic]]), bone(root, [[fore, m.organic], ...(cuff ? [[wrap, cuff]] : [])])],
    lL: [bone(root, [[thigh, m.denim], [knee, m.organic]]), bone(root, [[shin, m.organic]])], lR: [bone(root, [[thigh, m.denim], [knee, m.organic]]), bone(root, [[shin, m.organic]])],
  };
  const d = V(), j = V(), pv = V(), y = V(), x = V(), z = V(), mt = new THREE.Matrix4(), sh = V(), end = V();
  const aim = (g, from, to, front) => { g.position.copy(from); y.subVectors(from, to).normalize(); z.copy(front).addScaledVector(y, -front.dot(y)).normalize(); x.crossVectors(y, z); g.quaternion.setFromRotationMatrix(mt.makeBasis(x, y, z)); };
  const solve = ([A, B], a, b, l1, l2, pole, front) => {
    d.subVectors(b, a); const len = clamp(d.length(), .05, l1 + l2 - .002); d.normalize();
    const u = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - u * u));
    pv.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); j.copy(a).addScaledVector(d, u).addScaledVector(pv, h);
    end.copy(a).addScaledVector(d, len); aim(A, a, j, front); aim(B, j, end, front);
  };
  const hip = V(), pA = V(), front = V();
  function pose(p) {
    torso.rotation.set(p.pitch || 0, p.twist || 0, p.lean || 0); torso.updateMatrix();
    head.rotation.set((p.headPitch ?? -(p.pitch || 0) * .8), p.look || 0, -(p.lean || 0) * .8);
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      sh.set(s * .142, .318, 0).applyMatrix4(torso.matrix);
      solve(limbs['a' + k], sh, p['hand' + k], UARM, FARM, pA.set(s * .8, -1, -.35), front.set(0, .3, 1));
      if (p['grip' + k]) { p['grip' + k].copy(end); p['ax' + k].copy(p['rope' + k]); }
      hip.set(s * .07, -.02, .0);
      solve(limbs['l' + k], hip, p['foot' + k], THIGH, SHIN, pA.set(s * (p.kneeOut ?? .25), p.kneeUp ?? 1, p.kneeFwd ?? .2), p.toe || front.set(0, 1, .25));
    }
  }
  return { group: root, pose, head, dispose() { for (const x of own) { x.map?.dispose(); x.normalMap?.dispose(); x.dispose(); } } };
}

// ---------------------------------------------------------------- the kart
function bearingGeometry(r) {
  return once('bearing' + r, () => {
    const w = .017, ring = (ri, ro, ww) => T4(lathe([[ri, -ww], [ro - .003, -ww], [ro, -ww + .003], [ro, ww - .003], [ro - .003, ww], [ri, ww], [ri, -ww]], 48), 0, 0, 0, 0, 0, Math.PI / 2);
    const mid = r * .64, br = r * .13, parts = [ring(r * .8, r, w), ring(r * .3, r * .5, w)], n = 9;
    for (let i = 0; i < n; i++) parts.push(T4(new THREE.SphereGeometry(br, 14, 10), 0, Math.cos(i / n * 6.283) * mid, Math.sin(i / n * 6.283) * mid));
    parts.push(T4(new THREE.TorusGeometry(mid, r * .035, 6, 40), 0, 0, 0, 0, Math.PI / 2)); return merge(parts);
  });
}
const strokes = (g, x, y, w, h, col) => { // brush-painted fill: ridges, thin spots, ragged ends
  g.save(); g.globalAlpha = .9; g.fillStyle = col; g.fillRect(x, y, w, h);
  for (let i = 0; i < w * h / 900; i++) { const v = R(); g.globalAlpha = .05 + R() * .08; g.fillStyle = v < .5 ? '#000' : '#fff'; g.fillRect(x + R() * w, y + R() * h, 1 + R() * 1.5, 30 + R() * 120); }
  g.restore();
};
const scuffs = (g, w, h, n) => { for (let i = 0; i < n; i++) { g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 6.28); g.fillStyle = R() < .6 ? 'rgba(200,160,105,.75)' : 'rgba(40,28,18,.35)'; g.beginPath(); g.ellipse(0, 0, 1 + R() * 9, .6 + R() * 1.8, 0, 0, 6.3); g.fill(); g.restore(); } };
const roundel = (g, x, y, r, num) => { g.fillStyle = '#f3eee0'; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, q = r * (1 + Math.sin(i * 2.4) * .012); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); g.fillStyle = '#141414'; g.font = `900 ${r * 1.3}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), x, y + r * .06); };

function deckTexture(c) {
  return canvasTex(512, 1024, (g, w, h) => {
    g.drawImage(tex.plywood.diff.image, 0, 0, w, w); g.drawImage(tex.plywood.diff.image, 0, w, w, w); g.fillStyle = 'rgba(255,205,130,.25)'; g.fillRect(0, 0, w, h);
    strokes(g, 14, 12, w - 28, h - 24, c.a);
    const cx = w / 2, f = (x, y, a, b) => strokes(g, x, y, a, b, c.b);
    if (c.stripe === 'center') f(cx - 44, 12, 88, h - 24);
    if (c.stripe === 'twin') { f(cx - 96, 12, 40, h - 24); f(cx + 56, 12, 40, h - 24); }
    if (c.stripe === 'split') f(cx, 12, w / 2 - 14, h - 24);
    if (c.stripe === 'chevron') { g.globalAlpha = .92; g.fillStyle = c.b; for (let k = 0; k < 4; k++) { const y = 560 + k * 104; g.beginPath(); g.moveTo(16, y); g.lineTo(cx, y + 120); g.lineTo(w - 16, y); g.lineTo(w - 16, y + 44); g.lineTo(cx, y + 164); g.lineTo(16, y + 44); g.fill(); } g.globalAlpha = 1; }
    scuffs(g, w, h, 160);
    for (const [x, y] of [[40, 60], [w - 40, 60], [40, h - 90], [w - 40, h - 90], [cx, h - 230]]) { g.fillStyle = '#2b2723'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.fillStyle = '#9b9a94'; g.beginPath(); g.arc(x - 1, y - 1, 4, 0, 7); g.fill(); }
  });
}
function plateTexture(c) {
  return canvasTex(512, 384, (g, w, h) => {
    g.drawImage(tex.plywood.diff.image, 0, 0, w, w); strokes(g, 10, 10, w - 20, h - 20, c.b); strokes(g, 10, h - 74, w - 20, 40, c.a); roundel(g, w / 2, h / 2 - 28, 118, c.num); scuffs(g, w, h, 60);
  });
}
function noseTexture(c) {
  return canvasTex(256, 256, (g, w, h) => { g.drawImage(tex.plywood.diff.image, 0, 0, w, h); strokes(g, 6, 6, w - 12, h - 12, c.a); if (c.stripe !== 'none') strokes(g, w / 2 - 22, 6, 44, h - 12, c.b); g.save(); g.translate(w / 2, h / 2 + 6); roundel(g, 0, 0, 58, c.num); g.restore(); scuffs(g, w, h, 40); });
}
const _a = V(), _b = V(), _c = V();
// A steering rope: tied to the axle, up to the fist, through it, and a short tail hanging out past the thumb.
const SPAN = 14, HOLD = 3, TAIL = 9, RINGS = SPAN + HOLD + TAIL, SIDES = 7, ROPE_R = .0075;
function ropeGeometry() {
  const g = new THREE.BufferGeometry(), n = RINGS * (SIDES + 1), uv = new Float32Array(n * 2), idx = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j <= SIDES; j++) {
    const o = i * (SIDES + 1) + j; uv[o * 2] = j / SIDES; uv[o * 2 + 1] = i < SPAN ? i : SPAN + (i - SPAN) * .7;
    if (i < RINGS - 1 && j < SIDES) idx.push(o, o + 1, o + SIDES + 1, o + 1, o + SIDES + 2, o + SIDES + 1);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const ropePts = Array.from({ length: RINGS }, () => V());
/** e: knot on the axle, h: middle of the fist, ax: unit vector through the fist towards the axle side, sag: dip in the middle, end: where the tail hangs to. */
function layRope(m, e, h, ax, sag, end) {
  const P = ropePts, half = .034;
  _a.copy(h).addScaledVector(ax, half); _b.copy(h).addScaledVector(ax, -half); _c.copy(_b).addScaledVector(ax, -.035);
  for (let i = 0; i < SPAN; i++) { const t = i / (SPAN - 1); P[i].lerpVectors(e, _a, t).y -= 4 * t * (1 - t) * sag; }
  for (let i = 0; i < HOLD; i++) P[SPAN + i].lerpVectors(_a, _b, (i + 1) / HOLD);
  for (let i = 1; i <= TAIL; i++) { const t = i / TAIL, u = 1 - t; P[SPAN + HOLD + i - 1].set(0, 0, 0).addScaledVector(_b, u * u).addScaledVector(_c, 2 * u * t).addScaledVector(end, t * t); }
  const p = m.geometry.attributes.position, q = m.geometry.attributes.normal; _b.set(1, 0, 0);
  for (let i = 0; i < RINGS; i++) {
    _a.subVectors(P[Math.min(i + 1, RINGS - 1)], P[Math.max(i - 1, 0)]).normalize(); _b.addScaledVector(_a, -_a.dot(_b)).normalize(); _c.crossVectors(_a, _b); // the frame is carried along, so the rope never twists
    for (let j = 0; j <= SIDES; j++) { const w = j / SIDES * Math.PI * 2, c = Math.cos(w), d = Math.sin(w), x = _b.x * c + _c.x * d, y = _b.y * c + _c.y * d, z = _b.z * c + _c.z * d, o = i * (SIDES + 1) + j; q.setXYZ(o, x, y, z); p.setXYZ(o, P[i].x + x * ROPE_R, P[i].y + y * ROPE_R, P[i].z + z * ROPE_R); }
  }
  p.needsUpdate = q.needsUpdate = true;
}
const blobTex = () => once('blob', () => canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.8)'); r.addColorStop(.5, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }));

// How the skinned driver sits, in metres and radians: hips to front axle, hips forward of and above the usual seat point,
// recline (a touch more than the backrest, so the shoulders press into it), slope of the soles, ankle above the sole and in front of the heel.
const KNOT = { x: .3, y: .052, z: .012 }; // where the ropes are tied, from the middle of the front axle
const SEAT = { reach: .66, z: -.022, y: .016, back: -.26, sole: .3, ankle: .088, heel: .053 };

/** Lifts or lowers a kart until its lowest wheel, of radius r, stands on the ground. floor(x, z): the height of the ground. */
export function settle(group, wheels, r, floor) {
  group.updateMatrixWorld(true); let gap = 9;
  for (const w of wheels) { w.getWorldPosition(_a); _b.set(1, 0, 0).transformDirection(w.matrixWorld); if (_b.y > 0) _b.negate(); const m = Math.sqrt(Math.max(1e-6, 1 - _b.y * _b.y)); _c.set(_b.x * _b.y, _b.y * _b.y - 1, _b.z * _b.y).multiplyScalar(r / m); _a.add(_c).addScaledVector(_b, .017); gap = Math.min(gap, _a.y - floor(_a.x, _a.z)); }
  group.position.y -= gap; group.updateMatrixWorld(true); return gap;
}
// The points under each shoe of a skinned kid, picked once: the lowest ones as the kid was made.
const soles = new WeakMap();
function solesOf(kid) {
  if (soles.has(kid)) return soles.get(kid); const L = [], R = [];
  kid.group.traverse(o => {
    if (!o.isSkinnedMesh) return; const side = o.skeleton.bones.map(b => /left(foot|toe)/i.test(b.name) ? L : /right(foot|toe)/i.test(b.name) ? R : null), p = o.geometry.attributes.position, I = o.geometry.attributes.skinIndex, G = o.geometry.attributes.skinWeight;
    for (let i = 0; i < p.count; i++) { let b = 0; for (let c = 1; c < 4; c++) if (G.getComponent(i, c) > G.getComponent(i, b)) b = c; side[I.getComponent(i, b)]?.push({ o, i, y: _a.fromBufferAttribute(p, i).applyMatrix4(o.bindMatrix).y }); }
  });
  const out = [L, R].map(l => { let lo = 1e9, hi = -1e9; for (const q of l) { lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); } const low = l.filter(q => q.y < lo + (hi - lo) * .16), n = Math.ceil(low.length / 60); return low.filter((q, i) => i % n === 0); }); soles.set(kid, out); return out;
}
/** How far the lowest point of each shoe is above the ground, left and right, in the pose P. */
export function shoes(kid, P, floor) {
  return solesOf(kid).map((l, k) => {
    if (!l.length) { kid.group.localToWorld(_a.copy(k ? P.footR : P.footL)); return _a.y - .02 * kid.group.scale.y - floor(_a.x, _a.z); } // a modelled kid
    let m = 9; for (const q of l) { q.o.getVertexPosition(q.i, _a); q.o.localToWorld(_a); m = Math.min(m, _a.y - floor(_a.x, _a.z)); } return m;
  });
}
/**
 * Poses a kid with the shoes on the ground: each foot moves until its sole is `up` (left, right) above it, and where a leg can't reach
 * that low the whole kid comes down. flat: a kid standing still keeps the soles flat on the slope. after(): the body has moved.
 */
export function plant(kid, P, floor, up = [0, 0], { flat = false, after, rounds = 3 } = {}) {
  const g = kid.group, y = g.rotation.y, dx = Math.sin(y) * .15, dz = Math.cos(y) * .15, x = g.position.x, z = g.position.z, sc = g.scale.y;
  P.toe.set(0, (floor(x + dx, z + dz) - floor(x - dx, z - dz)) / .3, 1).normalize(); P.sole = flat ? (P.flat ||= V()).set(0, -P.toe.z, P.toe.y) : null; if (flat) { P.footL.y += .08; P.footR.y += .08; }
  const pose = () => { kid.pose(P); g.updateMatrixWorld(true); }; pose(); let c;
  for (let i = 0; i < rounds; i++) { c = shoes(kid, P, floor); P.footL.y += (up[0] - c[0]) / sc; P.footR.y += (up[1] - c[1]) / sc; pose(); }
  c = shoes(kid, P, floor); const off = Math.min(c[0] - up[0], c[1] - up[1]); if (Math.abs(off) < .001) return [c[0] - up[0], c[1] - up[1], 0];
  g.position.y -= off; g.updateMatrixWorld(true); if (after) { P.footL.y += off / sc; P.footR.y += off / sc; after(); pose(); } return [c[0] - up[0] - off, c[1] - up[1] - off, off];
}
/** How a friend stands to push a kart by its backrest: bent over the back of the deck with the feet behind it. z: where the hips are, along the kart. */
export function pushStance({ hands, end }) {
  const over = hands[0].z - end, ahead = clamp(over + .16, .46, .7), z = hands[0].z - ahead, reach = lerp(.26, .2, clamp((over - .5) / .25, 0, 1)), low = Math.max(0, .52 - hands[0].y);
  return { z, x: .05, hipY: .65 - low * 1.2, hips: lerp(.5, .8, (ahead - .46) / .24), pitch: lerp(1.05, 1.4, (ahead - .46) / .24) + low * 4, reach, foot: Math.min(-.15, end - z - .02 - reach), high: .12 }; // foot: how far behind the hips the steps are centred
}
/** c: {a, b, stripe, num, wb, br, bl, hat, girl, seed, driver} */
export function makeKart(c) {
  const m = materials(), st = kartStats(c), L = st.L, r = st.wheelR, group = new THREE.Group(), own = [], mine = x => (own.push(x), x);
  const lacquer = (map, o = {}) => mine(new THREE.MeshPhysicalMaterial({ map, normalMap: tex.plywood.nor, normalScale: new THREE.Vector2(.5, .5), roughness: .5, clearcoat: .45, clearcoatRoughness: .3, ...o }));
  const deckY = r + .075, len = L + .5, deckZ = .06, rearZ = -L / 2, frontZ = L / 2, zF = deckZ + len / 2, zB = deckZ - len / 2;
  const paintA = lacquer(null, { color: c.a, normalMap: null }), paintB = lacquer(null, { color: c.b, normalMap: null });
  // deck: one plywood sheet, sawn narrower towards the nose
  {
    const s = new THREE.Shape(), W = .25, n = .185; s.moveTo(-W + .02, -zB); s.lineTo(W - .02, -zB); s.quadraticCurveTo(W, -zB, W, -zB - .02); s.lineTo(W, -frontZ + .22); s.lineTo(n, -zF + .03); s.quadraticCurveTo(n - .01, -zF, n - .04, -zF); s.lineTo(-n + .04, -zF); s.quadraticCurveTo(-n + .01, -zF, -n, -zF + .03); s.lineTo(-W, -frontZ + .22); s.lineTo(-W, -zB - .02); s.quadraticCurveTo(-W, -zB, -W + .02, -zB);
    const g = new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1, curveSegments: 6 }), p = g.attributes.position, uv = g.attributes.uv, caps = g.groups[0].count;
    for (let i = 0; i < p.count; i++) if (i < caps) uv.setXY(i, p.getX(i) / .5 + .5, (p.getY(i) + zF) / len); else uv.setXY(i, uv.getX(i) * 4, uv.getY(i) * 24);
    // shape y was -z, so v runs 0 at the nose to 1 at the back
    g.rotateX(-Math.PI / 2); own.push(g); mesh(g, [lacquer(deckTexture(c)), m.plyEdge], 0, deckY - .012, 0, group);
  }
  // spine beam and seat battens under the deck
  mesh(rbox(.09, .045, Math.round((L - .1) * 100) / 100), m.beam, 0, deckY - .036, 0, group);
  mesh(rbox(.44, .03, .06), m.beam, 0, deckY - .028, zB + .05, group);
  const wheels = [], bolts = [];
  const axle = z => {
    const a = new THREE.Group(); a.position.set(0, r, z); group.add(a);
    mesh(rbox(.72, .052, .07, .005), m.beam, 0, .014, 0, a); mesh(cyl(r * .3, r * .3, .9, 14), m.beam, 0, 0, 0, a).rotation.z = Math.PI / 2;
    for (const x of [-.42, .42]) {
      const w = mesh(bearingGeometry(r), m.steel, x, 0, 0, a); wheels.push(w);
      mesh(cyl(r * .78, r * .78, .012, 28), m.dark, x, 0, 0, a).rotation.z = Math.PI / 2;
      mesh(cyl(r * .36, r * .36, .012, 6), m.iron, x + Math.sign(x) * .026, 0, 0, a).rotation.z = Math.PI / 2; // washer and nail
      mesh(rbox(.05, .012, .082, .003), m.iron, x - Math.sign(x) * .1, .042, 0, a);                           // tin strap
    }
    return a;
  };
  axle(rearZ); const front = axle(frontZ);
  mesh(cyl(.02, .02, .008, 20), m.steel, 0, .096, 0, front); mesh(cyl(.0125, .0125, .02, 6), m.steel, 0, .106, 0, front); // king-pin
  // the skinned driver sits where his back meets the backrest and his soles meet the board under the nose plate
  const sits = hasDriver(c), fit = buildOf(c), thick = fit.size * (1 + (fit.girth - 1) * .8), restZ = frontZ + .07, seatZ = Math.max(rearZ + .06, frontZ - (sits ? SEAT.reach * fit.size : .74)), backZ = seatZ - .165;
  const backT = lacquer(plateTexture(c)), back = mesh(once('back', () => { const s = new THREE.Shape(); s.moveTo(-.23, -.17); s.lineTo(.23, -.17); s.lineTo(.23, .11); s.quadraticCurveTo(.23, .17, .17, .18); s.lineTo(-.17, .18); s.quadraticCurveTo(-.23, .17, -.23, .11); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .016, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1 }), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < g.groups[0].count; i++) uv.setXY(i, .5 + (p.getZ(i) > .008 ? 1 : -1) * p.getX(i) / .46, (p.getY(i) + .17) / .35); return g; }), [backT, m.plyEdge], 0, deckY + .185, backZ - .02, group); back.rotation.x = -.2;
  for (const x of [-.17, .17]) { const b = mesh(rbox(.03, .24, .03), m.beam, x, deckY + .09, backZ - .09, group); b.rotation.x = .62; }
  // side rails and painted nose plate
  for (const x of [-1, 1]) mesh(rbox(.028, .06, Math.round(L * 58) / 100, .005), paintB, x * .255, deckY + .022, deckZ - .08, group);
  const nose = mesh(once('nose', () => { const s = new THREE.Shape(); s.moveTo(-.19, 0); s.lineTo(.19, 0); s.lineTo(.13, .25); s.quadraticCurveTo(0, .3, -.13, .25); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1 }), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < g.groups[0].count; i++) uv.setXY(i, p.getX(i) / .38 + .5, 1 - p.getY(i) / .28); g.rotateX(Math.PI / 2); return g; }), [lacquer(noseTexture(c)), m.plyEdge], 0, deckY + .125, zF - .24, group); nose.rotation.x = .38;
  mesh(rbox(.32, .09, .02, .004), paintA, 0, deckY + .06, zF - .23, group);
  mesh(rbox(.46, .05, .022, .006), paintB, 0, deckY - .005, zF + .012, group); // bumper
  // a pennant on a springy wire
  const flagPivot = new THREE.Group(); flagPivot.position.set(-.2, deckY, zB + .06); group.add(flagPivot);
  mesh(cyl(.0025, .004, .85, 6), m.iron, 0, .42, 0, flagPivot);
  const flagG = new THREE.PlaneGeometry(.24, .15, 10, 2); { const p = flagG.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getX(i) + .12) / .24; p.setXYZ(i, 0, p.getY(i) * (1 - t * .92), -t * .24); } } own.push(flagG);
  const flag = mesh(flagG, mine(new THREE.MeshStandardMaterial({ color: c.a, side: THREE.DoubleSide, roughness: .9 })), 0, .765, 0, flagPivot), flagBase = flagG.attributes.position.array.slice();
  // ballast tied on behind the seat
  const bz = Math.max(backZ - .2, zB + .1);
  if (c.bl === 'sandbag') { const g = once('sack', () => { const s = new THREE.SphereGeometry(.12, 26, 18), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + .05 * Math.sin(x * 60 + z * 30) + .03 * Math.sin(y * 90); p.setXYZ(i, Math.sign(x) * Math.pow(Math.abs(x) / .12, .75) * .17 * q, Math.max(-.055, y * .62) * q, z * .72 * q); } s.computeVertexNormals(); return s; }); mesh(g, m.hessian, 0, deckY + .065, bz, group); for (const x of [-.07, .07]) mesh(once('tie', () => T4(new THREE.TorusGeometry(.083, .006, 6, 28), 0, 0, 0, 0, Math.PI / 2, 0, V(1, .82, 1.05))), m.rope, x, deckY + .062, bz, group); }
  if (c.bl === 'brick') for (const [x, y, ry] of [[-.095, 0, .05], [.095, 0, -.04], [-.08, 1, -.08], [.1, 1, .1]]) mesh(rbox(.16, .062, .1, .006), m.brick, x, deckY + .044 + y * .064, bz, group).rotation.y = ry;
  // soft contact shadow
  const blob = new THREE.Mesh(once('blobG', () => new THREE.PlaneGeometry(1.15, 1)), once('blobM', () => new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: .75, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -16 }))); blob.rotation.x = -Math.PI / 2; blob.scale.y = len * 1.2; blob.position.set(0, .012, 0); blob.renderOrder = 2; group.add(blob);

  const kid = makeKid(c); kid.group.position.set(0, deckY + (sits ? (.098 + SEAT.y) * thick : .098), seatZ + (sits ? (.165 + SEAT.z) * thick - .165 + (c.top && c.top !== 'tee' ? .012 : 0) : 0)); group.add(kid.group);
  const hy = kid.group.position.y, ropes = [0, 1].map(() => mesh(ropeGeometry(), m.rope, 0, 0, 0, group)); ropes.forEach(q => { q.name = 'rope'; q.frustumCulled = false; own.push(q.geometry); });
  const knot = once('knot', () => new THREE.SphereGeometry(.0135, 10, 8).scale(1, .85, 1)), ends = ropes.map(() => mesh(knot, m.rope, 0, 0, 0, group)); // the tails end in a knot
  for (const x of [-KNOT.x, KNOT.x]) { mesh(knot, m.rope, x, KNOT.y, KNOT.z, front); for (const d of [-.006, .006]) mesh(once('lash', () => new THREE.TorusGeometry(.038, .0065, 6, 20).rotateY(Math.PI / 2).scale(1, .85, 1.12)), m.rope, x + d, .014, 0, front); }
  const hL = V(), hR = V(), fL = V(), fR = V(), eL = V(), eR = V(), wl = V(), wr = V(), toe = V(), sole = V(), P = { handL: hL, handR: hR, footL: fL, footR: fR, toe, ropeL: V(), ropeR: V(), gripL: V(), gripR: V(), axL: V(), axR: V() };
  let brake = 0, lean = 0;
  // back flat on the backrest, heels on the deck and soles against the front board, until he drags his feet to brake
  function sit(del, sx) {
    const a = lerp(SEAT.sole, 1.4, brake), ca = Math.cos(a), sa = Math.sin(a), kz = kid.group.position.z, edge = .125, deck = .01;
    toe.set(0, ca, sa); sole.set(0, -sa, ca); P.sole = sole;
    const heelY = deckY + deck, heelZ = restZ - (edge - deck) * Math.tan(SEAT.sole), up = SEAT.heel * fit.size, off = SEAT.ankle * fit.size;
    const y0 = heelY + ca * up + sa * off, z0 = heelZ + sa * up - ca * off, y1 = .01 + ca * up + sa * off, z1 = kz + .5;
    for (const [f, s] of [[fL, 1], [fR, -1]]) f.set(s * lerp(.085, .36, brake), lerp(y0, y1 + s * sx, brake) - hy + Math.sin(brake * Math.PI) * .1, lerp(z0, z1, brake) - kz);
    P.kneeOut = lerp(.12, .3, brake); P.hips = P.pitch = SEAT.back; P.twist = -del * .15; P.lean = -lean * .25; P.headPitch = -SEAT.back + .04;
  }
  /** del: axle angle; spin: wheel angle; o: {speed, brake, dt, t, bump} */
  function update(del, spin, o = {}) {
    const dt = o.dt || 0, t = o.t || 0, sp = Math.min(1, (o.speed || 0) / 14), k = 1 - Math.exp(-dt * 9);
    brake += ((o.brake ? 1 : 0) - brake) * k; lean += (clamp(-del * (1 + sp * 2.2), -.5, .5) - lean) * k;
    front.rotation.y = -del; for (const w of wheels) w.rotation.x = spin;
    const cs = Math.cos(del), sn = Math.sin(del); for (const [e, x] of [[eL, KNOT.x], [eR, -KNOT.x]]) e.set(x * cs - KNOT.z * sn, r + KNOT.y, frontZ + x * sn + KNOT.z * cs);
    const j = Math.sin(t * 31) * .003 * sp;
    // Hands outside the knees, wider still when braking, so the ropes run clear of the legs. A rope can't stretch: each hand
    // stays one rope's length from its end of the axle, and the one giving way lets a little slack in.
    const hx = lerp(.25, .45, brake), hyy = lerp(.215, .23, brake), hz = lerp(sits ? .21 : .25, .2, brake), kp = kid.group.position;
    const dx = hx - KNOT.x, dy = hyy + kp.y - r - KNOT.y, dz = hz + kp.z - frontZ - KNOT.z, rope = Math.sqrt(dx * dx + dy * dy + dz * dz);
    for (const [h, e, s] of [[hL, eL, 1], [hR, eR, -1]]) { const x = s * hx - e.x, y = hyy + s * j + kp.y - e.y, give = Math.max(0, s * del) * .03; h.set(s * hx, hyy + s * j, e.z - Math.sqrt(Math.max(.01, (rope - give) ** 2 - x * x - y * y)) - kp.z); }
    P.ropeL.subVectors(eL, kp).sub(hL).normalize(); P.ropeR.subVectors(eR, kp).sub(hR).normalize();
    // feet steer the axle, or scrape along the ground
    const ax = frontZ - seatZ - .055, g = .43 * brake, sx = Math.sin(t * 40) * .008 * brake;
    fL.set(lerp(.1, .315, brake), lerp(r + .07 - hy + .09, -hy + .035 + sx, brake), ax - g * .55 + .12 * sn * (1 - brake)); fR.set(-lerp(.1, .315, brake), lerp(r + .07 - hy + .09, -hy + .035 - sx, brake), ax - g * .55 - .12 * sn * (1 - brake));
    toe.set(0, 1, lerp(.55, .9, brake)); P.kneeOut = lerp(.04, .3, brake);
    P.pitch = -.13 + sp * .1 - brake * .12; P.lean = -lean * .6; P.twist = del * .3; P.look = -del * .9; P.headPitch = .06 - sp * .06 + brake * .06; if (sits) sit(del, sx);
    kid.pose(P);
    // the ropes go where the fists really are, whatever the arms could reach
    for (const [q, g, ax, e, s] of [[0, P.gripL, P.axL, eL, 1], [1, P.gripR, P.axR, eR, -1]]) {
      wl.copy(g).add(kp); const slack = Math.max(.0008, rope + .0008 - wl.distanceTo(e)), sway = Math.sin(t * 5.3 + s) * .006 + Math.sin(t * 9.1 + s * 2) * .01 * sp;
      wr.set(wl.x + s * .045 - lean * .05 + sway, wl.y - .15 + sp * .02, wl.z - .03 - sp * .035 + sway); layRope(ropes[q], e, wl, ax, Math.min(.06, Math.sqrt(.375 * rope * slack)), wr); ends[q].position.copy(wr);
    }
    flagPivot.rotation.set(-.1 - sp * .28 + Math.sin(t * 9) * .02, 0, Math.sin(t * 7.3) * .03 + lean * .1);
    const fp = flagG.attributes.position; for (let i = 0; i < fp.count; i++) { const z = flagBase[i * 3 + 2], q = -z / .24; fp.setX(i, Math.sin(q * 6 - t * (8 + sp * 14)) * .035 * q); fp.setY(i, flagBase[i * 3 + 1] - q * q * .09 * (1 - sp)); } fp.needsUpdate = true;
  }
  update(0, 0);
  back.updateMatrix(); const grab = { hands: [.12, -.12].map(x => V(x, .15, -.03).applyMatrix4(back.matrix)), end: zB }; // for whoever pushes: the top of the backrest from behind, and where the deck ends
  return { group, grab, wheels, update, dispose() { kid.dispose(); for (const x of own) { if (x.isMaterial && x.map) x.map.dispose(); x.dispose(); } } };
}

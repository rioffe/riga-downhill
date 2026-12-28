// Builds the park around a track: terrain, path, planting, furniture, spectators, skyline.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PATH_HALF, STEP, clamp, lerp, hash2, vnoise, mulberry32, profile, buildTrack, placeScenery, SUNK, SIZE } from './sim.js';
import { tex, canvasTex, pbr } from './assets.js';
import { U, NOISE, makeSky, skyEnvironment, makeWinterSky, winterEnvironment, SKY_SUN_ANGLE, quality } from './render.js';
import { PlantField, GrassField, GRASS_TINT, newYearSpruce } from './foliage.js';
import { materials, mesh, rbox, cyl, makeKid, plant as setDown } from './kart.js';
import { people, isGirl } from './driver.js';
import { motes, snowfall } from './fx.js';
import { drawRiga, VIEW } from './riga.js';
import { snowGround, snowMaterial, pillow, snowman, newYearTree } from './snow.js';

const EXT = 45, OUT = 62;           // samples built past each end of the track; terrain half-width
const LOOK = {
  arkadijas: { sun: 0.62, elev: 37, haze: [0.50, 0.56, 0.60], fog: 0.0030 },
  meza: { sun: -0.6, elev: 34, haze: [0.52, 0.55, 0.54], fog: 0.0031 },
  bastejkalns: { sun: 0.75, elev: 38, haze: [0.52, 0.57, 0.61], fog: 0.0030 },
};
/** A winter afternoon: the sun is low, and the air between you and it is full of light. */
const FROST = {
  arkadijas: { sun: 0.55, elev: 17, haze: [0.60, 0.64, 0.74], fog: 0.0042, glow: [.62, .36, .16] },
  meza: { sun: -0.5, elev: 15.5, haze: [0.62, 0.62, 0.70], fog: 0.0044, glow: [.72, .38, .15] },
  bastejkalns: { sun: 0.66, elev: 18, haze: [0.58, 0.64, 0.76], fog: 0.0040, glow: [.58, .34, .16] },
};
const smooth = THREE.MathUtils.smoothstep;

let snowy = false; // while a winter park is being built
/** The sim's valley, but flattening into a wooded plateau beyond the hedges, where karts never go. */
function shape(d, s) {
  const a = Math.abs(d); if (a <= 33) return profile(d, s) + (snowy ? .19 * Math.exp(-(((a - 5.15) / .55) ** 2)) * (.55 + .9 * vnoise(s * .45, d > 0 ? 3 : 8)) : 0); // in winter, what was shovelled off the path lies beside it
  const e = a - 33; return profile(Math.sign(d) * 33, s) + 5 * (1 - Math.exp(-e / 7)) + e * .06 + (vnoise(s * .03 + 5, d * .05) - .5) * 2 * Math.min(1, e / 6);
}

function terrainMaterial(kind) {
  const path = kind === 'path', m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.onBeforeCompile = s => {
    const t = (n, k) => ({ value: tex[n][k] });
    Object.assign(s.uniforms, U, path ? { a1: t('asphalt_04', 'diff'), a1n: t('asphalt_04', 'nor'), a2: t('asphalt_02', 'diff'), a2n: t('asphalt_02', 'nor'), a1r: t('asphalt_04', 'rough') } : { gr: t('leafy_grass', 'diff'), grn: t('leafy_grass', 'nor'), lf: t('forest_leaves_02', 'diff'), lfn: t('forest_leaves_02', 'nor') }, { dt: t('forrest_ground_03', 'diff'), dtn: t('forrest_ground_03', 'nor') });
    s.vertexShader = 'attribute vec3 aSD; varying vec3 vSD; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSD = aSD; vW = position;');
    const common = `varying vec3 vSD; varying vec3 vW; vec3 gN; float gR; uniform sampler2D dt, dtn; ${NOISE}
      vec3 nm(sampler2D t, vec2 u){ return texture2D(t, u).xyz * 2. - 1.; }\n`;
    const frag = path ? `
      vec2 w = vW.xz; float ad = abs(vSD.y), big = fbm(w * .16), sml = vn(w * 2.3);
      float k = smoothstep(.42, .62, big);
      vec3 c = mix(texture2D(a1, w / 3.1).rgb * vec3(.84, .81, .76), texture2D(a2, w / 3.).rgb * vec3(1.95, 1.88, 1.78), k);
      gN = mix(nm(a1n, w / 3.1), nm(a2n, w / 3.), k); gR = mix(texture2D(a1r, w / 3.1).r, .88, k);
      c *= .72 + .5 * fbm(w * .05 + 20.);
      // repair patches with tar seams
      vec2 cell = vec2(vSD.x / 9., (vSD.y + 20.) / 4.4), id = floor(cell), f = fract(cell); float hh = h21(id + 3.);
      if (hh > .74) { vec2 lo = vec2(.08 + .3 * h21(id), .1 + .25 * h21(id + 9.)), hi = vec2(.6 + .3 * h21(id + 5.), .7 + .22 * h21(id + 7.)); f += (vn(w * 5.) - .5) * .012;
        vec2 e = min(f - lo, hi - f) * vec2(9., 4.4); float ins = min(e.x, e.y); c = mix(c, c * .62, smoothstep(0., .02, ins)); c *= 1. - .6 * smoothstep(.05, .02, abs(ins)); gR = mix(gR, .82, smoothstep(.05, .02, abs(ins))); }
      // polished racing line, damp low spots
      c *= 1. - .1 * smoothstep(2.6, .4, ad);
      float wet = smoothstep(.74, .84, fbm(w * .23 + 41.) + (sml - .5) * .05) * smoothstep(4.3, 3., ad); c *= 1. - .5 * wet; gR = mix(gR, .3, wet * .8); gN = mix(gN, vec3(0., 0., 1.), wet * .92);
      // soil, needles and moss creeping in from the edges
      float edge = smoothstep(3.1, 4.55, ad + (fbm(w * .9) - .5) * 2.1 + (sml - .5) * .5); vec3 dc = texture2D(dt, w / 1.9).rgb; dc = mix(dc * vec3(.52, .46, .36), dc * vec3(.36, .46, .17), smoothstep(.5, .75, vn(w * .8 + 9.)));
      c = mix(c, dc, edge * .85); gN = mix(gN, nm(dtn, w / 1.9), edge); gR = mix(gR, .97, edge);
      c *= vSD.z; diffuseColor.rgb = c; gN.xy *= 1.25;` : `
      vec2 w = vW.xz; float ad = abs(vSD.y); mat2 rot = mat2(.8, .6, -.6, .8);
      vec3 g1 = texture2D(gr, w / 2.1).rgb, g2 = texture2D(gr, rot * w / 6.7).rgb; vec3 g = mix(g1, g2, .45); float l = dot(g, vec3(.33, .5, .17));
      vec3 c = mix(grassTint(w) * l * 5.2, g * vec3(.5, .62, .3), .3); gN = mix(nm(grn, w / 2.1), nm(grn, rot * w / 6.7), .4); gR = .92;
      float shade = 1. - vSD.z, nz = fbm(w * .35);
      float under = smoothstep(.12, .5, shade + (nz - .5) * .55); vec3 lc = mix(texture2D(lf, w / 2.6).rgb * vec3(.55, .6, .42), texture2D(dt, w / 2.3).rgb * vec3(.42, .37, .27), smoothstep(.4, .65, fbm(w * .12 + 3.)));
      c = mix(c, lc, under * .85); gN = mix(gN, nm(lfn, w / 2.6), under);
      float dirt = smoothstep(6.1, 4.6, ad + (fbm(w * .8) - .5) * 2.6); c = mix(c, texture2D(dt, w / 1.9).rgb * vec3(.5, .44, .34), dirt * .9); gN = mix(gN, nm(dtn, w / 1.9), dirt);
      c *= mix(1., vSD.z, .75); diffuseColor.rgb = c; gN.xy *= 1.4;`;
    s.fragmentShader = common + (path ? 'uniform sampler2D a1, a1n, a2, a2n, a1r;\n' : 'uniform sampler2D gr, grn, lf, lfn;\n' + GRASS_TINT) + s.fragmentShader
      .replace('#include <map_fragment>', frag)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', `{ vec3 N = inverseTransformDirection(normal, viewMatrix); float nf = 1. / (1. + length(vViewPosition) * .02); normal = normalize((viewMatrix * vec4(normalize(N + vec3(1., 0., 0.) * gN.x * nf + vec3(0., 0., 1.) * gN.y * nf), 0.)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'terrain' + kind; return m;
}

function bannerTex(text, checker) {
  return canvasTex(2048, 220, (g, w, h) => {
    if (checker) { const q = 55; for (let x = 0; x < w; x += q) for (let y = 0; y < h; y += q) { g.fillStyle = ((x + y) / q) % 2 ? '#1a1917' : '#ece6d8'; g.fillRect(x, y, q, q); } g.fillStyle = '#ece6d8'; g.fillRect(610, 0, 828, h); }
    else { g.fillStyle = '#b3172b'; g.fillRect(0, 0, w, h); g.fillStyle = '#ece6d8'; g.fillRect(0, 18, w, 9); g.fillRect(0, h - 27, w, 9); }
    g.fillStyle = checker ? '#1a1917' : '#f1ebdd'; g.font = '900 148px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; let x = w / 2 - (text.length - 1) * 52;
    for (const ch of text) { g.save(); g.translate(x, h / 2 + 8 + (Math.random() - .5) * 8); g.rotate((Math.random() - .5) * .05); g.fillText(ch, 0, 0); g.restore(); x += 104; } // lettered by hand
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,250,235'},.05)`; g.fillRect(Math.random() * w, 0, 1 + Math.random() * 14, h); }
  });
}
function chalkTex(kind) {
  return canvasTex(512, 512, (g, w) => {
    const cols = ['rgba(245,243,236,.9)', 'rgba(255,190,200,.9)', 'rgba(170,215,250,.9)', 'rgba(255,235,140,.9)']; g.lineCap = 'round'; g.lineWidth = 11; g.translate(w / 2, w / 2);
    const st = i => { g.strokeStyle = g.fillStyle = cols[i % 4]; };
    if (kind === 0) { st(0); g.lineWidth = 7; const q = 72; let n = 1; g.font = '700 46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; [[0], [0], [-1, 1], [0], [-1, 1], [0]].forEach((row, i) => { for (const c of row) { const x = c * q / 2 - q / 2, y = 215 - (i + 1) * q; g.strokeRect(x, y, q, q); g.fillText(n++, x + q / 2, y + q / 2); } }); }
    if (kind === 1) { st(3); g.beginPath(); g.arc(0, 0, 80, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 110, Math.sin(a) * 110); g.lineTo(Math.cos(a) * 175, Math.sin(a) * 175); g.stroke(); } g.beginPath(); g.arc(0, 8, 42, .3, 2.8); g.stroke(); g.beginPath(); g.arc(-26, -22, 5, 0, 7); g.arc(26, -22, 5, 0, 7); g.fill(); }
    if (kind === 2) { st(2); for (const y of [-120, 0, 120]) { g.beginPath(); g.moveTo(-90, y + 60); g.lineTo(0, y - 30); g.lineTo(90, y + 60); g.stroke(); } }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${.2 + Math.random() * .6})`; g.fillRect(Math.random() * w, Math.random() * w, 1 + Math.random() * 3, 1 + Math.random() * 3); } // rubbed by feet
  });
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const xf = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { const c = (g.index ? g.toNonIndexed() : g.clone()); return c.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); };
const merge = l => { for (const g of l) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return mergeGeometries(l); };

const worlds = {};
/** hill: one of HILLS; with winter: true, the same park in the snow. */
export function getWorld(hill) {
  const key = hill.key || hill.id + (hill.winter ? '-winter' : ''), cold = snowy = !!hill.winter;
  if (worlds[key]) return worlds[key];
  const T = buildTrack(hill), scen = placeScenery(T, hill), M = materials(), rnd = mulberry32(hill.seed * 31 + 77), look = { ...(cold ? FROST : LOOK)[hill.id], ...hill.light };
  const scene = new THREE.Scene(), N = T.N, horizon = new THREE.Color(...look.haze);
  let sx = 0, sz = 0; for (let i = 0; i < N; i++) { sx += T.tx[i]; sz += T.tz[i]; }
  const mean = Math.atan2(sx, sz), sunYaw = mean + look.sun, el = look.elev * Math.PI / 180; // low sun, ahead and to one side: long shadows, lit leaves
  const sunDir = V(Math.sin(sunYaw) * Math.cos(el), Math.sin(el), Math.cos(sunYaw) * Math.cos(el)), rot = Math.atan2(sunDir.z, sunDir.x) - SKY_SUN_ANGLE, glow = new THREE.Color(...(look.glow || [.52, .35, .17]));
  scene.fog = new THREE.FogExp2(horizon, look.fog); scene.environment = cold ? winterEnvironment(sunDir, .7, look.night) : skyEnvironment(rot, .56);
  const sky = cold ? makeWinterSky(horizon, look.night) : makeSky(rot, horizon); scene.add(sky);
  const sun = new THREE.DirectionalLight(cold ? 0xffc890 : 0xffdfb4, cold ? 4.6 : 5.2); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 260 }); sun.shadow.bias = -.00025; sun.shadow.normalBias = .045; sun.shadow.radius = 1.6; scene.add(sun, sun.target);

  // cross-section frames, continued in a straight line past both ends
  const frame = i => {
    const c = clamp(i, 0, N - 1), o = (i - c) * STEP, rise = i > N - 1 ? 6 * (1 - Math.exp(-o / 60)) : o * -.03;
    return { x: T.px[c] + T.tx[c] * o, z: T.pz[c] + T.tz[c] * o, sx: T.sx[c], sz: T.sz[c], tx: T.tx[c], tz: T.tz[c], h: T.H[c] + rise, k: i === c ? T.K[c] : 0, s: i * STEP };
  };
  const F = []; for (let i = -EXT; i < N + EXT; i++) F.push(frame(i));
  // where two legs of the track run close together, stop each one's terrain half way
  const other = F.map(() => [-1, -1]);
  const ext = F.map((f, a) => [-1, 1].map((sd, q) => { let e = OUT; for (let b = 0; b < F.length; b += 2) { if (Math.abs(a - b) < 22) continue; const dx = F[b].x - f.x, dz = F[b].z - f.z, along = (dx * f.sx + dz * f.sz) * sd; if (along > 0) { const lim = Math.max(12, (dx * dx + dz * dz) / (2 * along)); if (lim < e) { e = lim; other[a][q] = b; } } } return e; }));
  for (let pass = 0; pass < 3; pass++) for (let a = 1; a < F.length - 1; a++) for (const s of [0, 1]) ext[a][s] = Math.min(ext[a][s], (ext[a - 1][s] + ext[a + 1][s]) / 2 + 1.5);
  // ...and slope the ground between them so they meet instead of ending in a cliff
  let rise = F.map((f, a) => [0, 1].map(q => { const b = other[a][q]; if (b < 0) return 0; const sd = q ? 1 : -1, e = ext[a][q], g = F[b], d2 = (f.x + f.sx * sd * e - g.x) * g.sx + (f.z + f.sz * sd * e - g.z) * g.sz; return (g.h + shape(clamp(d2, -OUT, OUT), g.s) - f.h - shape(sd * e, f.s)) / 2 * clamp((OUT - e) / 8, 0, 1); }));
  for (let pass = 0; pass < 8; pass++) rise = rise.map((r, a) => r.map((v, q) => (rise[Math.max(0, a - 1)][q] + v * 2 + rise[Math.min(F.length - 1, a + 1)][q]) / 4));
  const lift = (a, d) => { const q = d > 0 ? 1 : 0, e = ext[a][q]; return rise[a][q] === 0 ? 0 : rise[a][q] * smooth(Math.abs(d), Math.min(9, e * .3), e); };
  const at = (f, a, d) => { let de = d; if (f.k * d > 0) { const lim = .8 / Math.abs(f.k); if (Math.abs(de) > lim) de = Math.sign(de) * (lim + (Math.abs(de) - lim) * .12); } return { x: f.x + f.sx * de, z: f.z + f.sz * de, y: f.h + shape(de, f.s) + lift(a, de), d: de }; };

  // ---- plants: the sim's trees (which karts can hit) plus a dense wood behind the hedges
  const plants = [], shadeGrid = new Map(), cell = 4, addShade = (x, z, r, a) => { for (let u = Math.floor((x - r) / cell); u <= Math.floor((x + r) / cell); u++) for (let v = Math.floor((z - r) / cell); v <= Math.floor((z + r) / cell); v++) { const k = u + ',' + v; (shadeGrid.get(k) || shadeGrid.set(k, []).get(k)).push([x, z, r, a]); } };
  const shadeAt = (x, z) => { let q = 1; for (const [a, b, r, s] of shadeGrid.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)) || []) { const d = Math.hypot(x - a, z - b) / r; if (d < 1) q *= 1 - s * (1 - d * d); } return Math.max(q, .3); };
  const tintFor = (kind, a, b) => { const c = new THREE.Color(); if (cold) return kind === 'pine' || kind === 'spruce' ? c.setRGB(.92 + a * .12, .96 + b * .1, 1) : c.setRGB(.93 + a * .07, .94 + b * .05, 1); if (kind === 'birch') c.setHSL(.2 + a * .05, .3, .62 + b * .16); else if (kind === 'linden') c.setHSL(.24 + a * .06, .3, .55 + b * .16); else c.setHSL(.28 + a * .06, .16, .56 + b * .16); if (a > .965 && kind !== 'pine') c.setHSL(.13, .55, .62); return c.multiplyScalar(1.12); };
  const plant = (kind, x, y, z, sc, rotY) => { const a = hash2(x, z), b = hash2(z, x + 3); plants.push({ kind, variant: Math.floor(a * 97), x, y, z, sc, sy: .92 + b * .2, rot: rotY, tint: tintFor(kind, hash2(x + 1, z), b), lean: (b - .5) * .07 }); if (kind !== 'bush') { addShade(x, z, 3.4 * sc, .3); addShade(x, z, .9 * sc, .55); } else addShade(x, z, 1.3 * sc, .5); };
  for (const t of scen.trees) { const f = frame(t.i); plant(t.kind, t.x, (Math.abs(t.d) > 33 ? f.h + shape(t.d, f.s) : t.y) + lift(t.i + EXT, t.d) - SUNK, t.z, t.sc * SIZE, t.rot); }
  for (const b of scen.bushes) { const f = frame(b.i); plant('bush', b.x, (Math.abs(b.d) > 33 ? f.h + shape(b.d, f.s) : b.y) + lift(b.i + EXT, b.d) - .08, b.z, b.sc * .95, b.x); }
  for (let a = 0; a < F.length; a++) for (const s of [0, 1]) {
    const past = a < EXT - 8 || a > N + EXT + 2, f = F[a], sd = s ? 1 : -1;
    for (let q = 0; q < (past ? 2 : 1.5); q++) { const d = past ? lerp(PATH_HALF + 3, 58, rnd()) : lerp(34, 60, Math.pow(rnd(), 1.2)); if (d > ext[a][s] - 1) continue; const p = at(f, a, d * sd); if (f.k * sd > 0 && Math.abs(p.d) < d - 3) continue; plant(rnd() < hill.pines ? (rnd() < .4 ? 'spruce' : 'pine') : (rnd() < .4 ? 'birch' : rnd() < .85 ? 'linden' : 'spruce'), p.x + (rnd() - .5) * 2, p.y - .15, p.z + (rnd() - .5) * 2, .9 + rnd() * .55, rnd() * 6.28); }
    if (rnd() < .55) { const d = lerp(31.5, 36, rnd()); if (d < ext[a][s] - 1) { const p = at(f, a, d * sd); if (Math.abs(p.d) > d - 3) plant('bush', p.x, p.y - .1, p.z, 1.2 + rnd() * .9, rnd() * 6); } } // the hedge
  }
  const field = new PlantField(scene, plants, true, cold);

  // ---- ground
  const cols = [60, 52, 45, 39, 35, 32, 29, 26, 23, 20, 17.5, 15, 13, 11, 9.5, 8.2, 7.1, 6.2, 5.5, 4.95, 4.55, 4.2], lanes = [...cols.map(d => -d), 0, ...cols.slice().reverse()];
  const ribbon = (ds, y0, skirt) => {
    const nc = ds.length + (skirt ? 2 : 0), pos = [], sd = [], uv = [], idx = [];
    F.forEach((f, a) => { for (let j = 0; j < nc; j++) {
      const q = skirt ? clamp(j - 1, 0, ds.length - 1) : j; let d = ds[q]; const lim = ext[a][d > 0 ? 1 : 0]; d = clamp(d, -lim, lim);
      const p = at(f, a, d), drop = skirt && (j === 0 || j === nc - 1) ? 45 : 0, hidden = skirt && Math.abs(d) < PATH_HALF - .1 ? .1 : 0;
      pos.push(p.x, p.y + y0 - drop - hidden, p.z); sd.push(f.s, p.d, drop ? .5 : shadeAt(p.x, p.z)); uv.push(p.x, p.z);
      if (a && j) { const o = a * nc + j; idx.push(o - nc - 1, o - 1, o - nc, o - nc, o - 1, o); }
    } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSD', new THREE.Float32BufferAttribute(sd, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const ground = new THREE.Mesh(ribbon(lanes, 0, true), cold ? snowGround('ground') : terrainMaterial('ground')); ground.receiveShadow = true; scene.add(ground);
  const path = new THREE.Mesh(ribbon([-PATH_HALF, -3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3, PATH_HALF], .02, false), cold ? snowGround('path') : terrainMaterial('path')); path.receiveShadow = true; scene.add(path);
  // the height of the ground as it is drawn, for whatever stands on it
  const net = m => { const sd = m.geometry.attributes.aSD, p = m.geometry.attributes.position.array; let n = 1; while (sd.getX(n) === sd.getX(0)) n++; const rows = sd.count / n; return { p, n, rows, s0: sd.getX(0), ds: (sd.getX(sd.count - 1) - sd.getX(0)) / (rows - 1) }; };
  // the height of triangle a b c over x z, or null beside it
  const tri = (p, a, b, c, x, z) => { a *= 3; b *= 3; c *= 3; const ux = p[b] - p[a], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vz = p[c + 2] - p[a + 2], qx = x - p[a], qz = z - p[a + 2], k = ux * vz - uz * vx; if (Math.abs(k) < 1e-9) return null; const u = (qx * vz - qz * vx) / k, v = (ux * qz - uz * qx) / k; return u < -1e-5 || v < -1e-5 || u + v > 1.00002 ? null : p[a + 1] + u * (p[b + 1] - p[a + 1]) + v * (p[c + 1] - p[a + 1]); };
  const road = net(path), wood = net(ground), spot = {};
  const read = (g, x, z, s) => {
    const c = Math.floor((s - g.s0) / g.ds) + 1; for (const e of [0, 1, -1, 2, -2]) { const r = c + e; if (r < 1 || r >= g.rows) continue; for (let j = 1; j < g.n; j++) { const o = r * g.n + j, h = tri(g.p, o - g.n - 1, o - 1, o - g.n, x, z) ?? tri(g.p, o - g.n, o - 1, o, x, z); if (h !== null) return h; } }
    return null;
  };
  const floor = (x, z, i) => { const q = T.sample(x, z, i, spot), s = q.s; return read(road, x, z, s) ?? read(wood, x, z, s) ?? q.h; };
  const plain = new THREE.Mesh(new THREE.CircleGeometry(1450, 48), new THREE.MeshStandardMaterial({ color: cold ? 0xb9c6da : 0x3c4a2a, roughness: 1 })); plain.rotation.x = -Math.PI / 2; plain.position.set(T.px[N - 1], T.H[N - 1] - 9, T.pz[N - 1]); scene.add(plain);

  let W_tree = null;

  // ---- granite kerb stones, some sunk or shifted
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), col = new THREE.Color(), kerb = [];
  for (let a = 4; a < F.length - 4; a++) for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) {
    if (rnd() < .06 || cold) continue; const f = F[a], g = F[a + 1], t = (k + .5) / 2, x = lerp(f.x + f.sx * sd * 4.5, g.x + g.sx * sd * 4.5, t), z = lerp(f.z + f.sz * sd * 4.5, g.z + g.sz * sd * 4.5, t), y = lerp(f.h, g.h, t), dx = g.x + g.sx * sd * 4.5 - f.x - f.sx * sd * 4.5, dz = g.z + g.sz * sd * 4.5 - f.z - f.sz * sd * 4.5, l = Math.hypot(dx, dz);
    kerb.push({ m: new THREE.Matrix4().compose(V(x, y - .02 - rnd() * .025, z), q4.setFromEuler(e4.set(-Math.atan2(g.h - f.h, l) + (rnd() - .5) * .03, Math.atan2(dx, dz) + (rnd() - .5) * .05, (rnd() - .5) * .16, 'YXZ')), V(1, 1, l / 2 * .985)), c: .55 + rnd() * .4, z: shadeAt(x, z) });
  }
  const km = new THREE.InstancedMesh(rbox(.15, .12, 1, .012), pbr('concrete_floor_worn_001', 1.5, 1.5, { color: 0xe8e0d0 }), kerb.length); kerb.forEach((k, i) => { km.setMatrixAt(i, k.m); km.setColorAt(i, col.setRGB(k.c * 3.4 * k.z, k.c * 3.3 * k.z, k.c * 3.05 * k.z)); }); km.receiveShadow = true; km.castShadow = false; km.frustumCulled = false; scene.add(km);

  // ---- grass and flowers in chunks
  const chunks = [], meadow = (hill.id === 'meza' ? .75 : 1) * (cold ? .16 : 1); // only the tallest stalks stick out of the snow
  for (let a = EXT - 14; a < N + EXT - 12; a += 10) {
    const n = Math.round(9000 * meadow), G = new Float32Array(n * 7), Fl = []; let c = 0;
    for (let i = 0; i < n; i++) {
      const t = a + rnd() * 10, i0 = Math.min(F.length - 2, t | 0), u = t - i0, f = F[i0], g = F[i0 + 1], sd = rnd() < .5 ? -1 : 1, d = sd * (PATH_HALF + .22 + Math.pow(rnd(), 1.55) * 21); if (Math.abs(d) > ext[i0][sd > 0 ? 1 : 0]) continue; if (f.k * d > 0 && Math.abs(d * f.k) > .75) continue;
      const x = lerp(f.x + f.sx * d, g.x + g.sx * d, u), z = lerp(f.z + f.sz * d, g.z + g.sz * d, u), sh = shadeAt(x, z), cl = vnoise(x * .35, z * .35); if (rnd() > .25 + cl * .9 || rnd() > sh * 1.35 || (cold && (cl < .5 || Math.abs(d) < PATH_HALF + 1.6))) continue;
      const y = lerp(f.h + shape(d, f.s) + lift(i0, d), g.h + shape(d, g.s) + lift(i0 + 1, d), u) - .02, edge = clamp((Math.abs(d) - PATH_HALF) / 3.5, 0, 1), o = c * 7; G[o] = x; G[o + 1] = y; G[o + 2] = z; G[o + 3] = rnd() * 6.283; G[o + 4] = (.1 + .13 * edge + .17 * cl * edge) * (.75 + rnd() * .6); G[o + 5] = rnd(); G[o + 6] = rnd(); c++;
      if (!cold && rnd() < .05 * smooth(vnoise(x * .12 + 30, z * .12), .45, .8)) { const kind = vnoise(x * .06 + 9, z * .06); Fl.push(x, y, z, rnd() * 6.283, .22 + rnd() * .16, rnd(), clamp(kind + (rnd() - .5) * .5, 0, 1)); }
    }
    const f = F[Math.min(F.length - 1, a + 5)]; chunks.push({ grass: G.slice(0, c * 7), flowers: new Float32Array(Fl), cx: f.x, cy: f.h + 3, cz: f.z, r: 30 });
  }
  const grass = new GrassField(scene, chunks, cold);

  // ---- fallen leaves gathering along the edges
  if (!cold) { const list = [], n = N * 14; const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.045, .024, .008, 0, 0, .003, .05, -.024, .008, 0], 3)); lg.setIndex([0, 3, 2, 0, 2, 1]); lg.computeVertexNormals();
    const im = new THREE.InstancedMesh(lg, new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), n); let c = 0;
    for (let i = 0; i < n; i++) { const a = EXT + rnd() * (N - 2), f = F[a | 0], g = F[(a | 0) + 1], u = a % 1, sd = rnd() < .5 ? -1 : 1, d = sd * (PATH_HALF - Math.pow(rnd(), 2.2) * 4.2), x = lerp(f.x + f.sx * d, g.x + g.sx * d, u), z = lerp(f.z + f.sz * d, g.z + g.sz * d, u); if (rnd() > (1.25 - shadeAt(x, z)) * (.4 + vnoise(x, z))) continue;
      const s = .6 + rnd() * .8; im.setMatrixAt(c, m4.compose(V(x, lerp(f.h + profile(d, f.s), g.h + profile(d, g.s), u) + .026, z), q4.setFromEuler(e4.set((rnd() - .5) * .5, rnd() * 6.28, (rnd() - .5) * .5)), V(s, s, s))); im.setColorAt(c++, col.setHSL(.085 + rnd() * .09, .55, .16 + rnd() * .22)); } im.count = c; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }

  // ---- decals: chalk drawings by the start, painted lines
  const decal = (s0, d0, wid, len, map, o = {}) => { const g = new THREE.PlaneGeometry(1, 1, 8, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = s0 + p.getY(i) * len, d = d0 - p.getX(i) * wid, a = s / STEP + EXT, f = F[a | 0], h = F[(a | 0) + 1], u = a % 1; p.setXYZ(i, lerp(f.x + f.sx * d, h.x + h.sx * d, u), 0, lerp(f.z + f.sz * d, h.z + h.sz * d, u)); p.setY(i, floor(p.getX(i), p.getZ(i), Math.round(s / STEP)) + .003); } g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: .95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -16, ...o })); m.receiveShadow = true; m.renderOrder = 1; scene.add(m); };
  if (!cold) { decal(T.pre + 7, 2.6, 2.2, 2.6, chalkTex(0)); decal(T.pre + 5, -2.4, 1.8, 1.8, chalkTex(1)); decal(T.pre + 13, 0, 1.6, 2.2, chalkTex(2)); decal(T.pre - 11, -.4, 1.7, 1.7, chalkTex(1)); for (let s = T.pre + 60; s < T.finishS - 30; s += 90 + rnd() * 90) decal(s, (rnd() - .5) * 4, 1.5, 1.7, chalkTex(1 + (rnd() * 2 | 0))); }
  const red = cold ? '190,30,45' : '20,20,20', worn = checker => canvasTex(1024, 96, (g, w, h) => { const q = 32; for (let x = 0; x < w; x += q) for (let y = 0; y < h; y += q) { g.fillStyle = checker && ((x + y) / q) % 2 ? `rgba(${red},.85)` : cold ? checker ? 'rgba(250,252,255,.5)' : `rgba(${red},.8)` : 'rgba(238,234,222,.92)'; g.fillRect(x, y, q, q); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .7})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 6, 1 + Math.random() * 3); } });
  decal(T.pre, 0, 8.7, .55, worn(false)); decal(T.finishS, 0, 8.7, .9, worn(true));

  // ---- furniture
  const inst = (geo, mat, list, shadow = true) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => im.setMatrixAt(i, m4.compose(V(p.x, p.y, p.z), q4.setFromEuler(e4.set(0, p.ry, 0)), V(1, 1, 1)))); im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); };
  const lamps = scen.props.filter(p => p.type === 'lamp').map(p => ({ ...p, ry: p.th + (p.side > 0 ? Math.PI : 0) })), benches = scen.props.filter(p => p.type === 'bench').map(p => ({ ...p, ry: p.th + (p.side > 0 ? Math.PI : 0) }));
  const cast = new THREE.MeshStandardMaterial({ color: 0x1f3129, metalness: .55, roughness: .5 }), globe = new THREE.MeshPhysicalMaterial({ color: 0xf6f1e2, roughness: .25, emissive: cold ? 0xffb45e : 0xffe2b0, emissiveIntensity: look.night ? 7 : cold ? 2.3 : .12, clearcoat: 1 }); // lit early in winter
  const post = new THREE.LatheGeometry([[0, 0], [.17, 0], [.17, .1], [.13, .16], [.12, .5], [.14, .55], [.09, .62], [.065, .9], [.05, 2.9], [.075, 2.95], [.045, 3.02], [.04, 3.4], [.11, 3.46], [.12, 3.52], [0, 3.52]].map(p => new THREE.Vector2(...p)), 20);
  inst(post, cast, lamps); inst(xf(new THREE.SphereGeometry(.2, 28, 20), 0, 3.7, 0), globe, lamps);
  { // a slatted bench on cast-iron scrolls, facing the path (+x)
    const prof = [[.27, .42, 0], [.18, .445, .03], [.08, .45, 0], [-.02, .445, -.03], [-.12, .44, -.08], [-.2, .53, -1.1], [-.235, .64, -1.25], [-.265, .75, -1.3], [-.29, .86, -1.35]];
    const slats = prof.map(([x, y, a]) => xf(rbox(.085, .028, 1.75, .008), x, y, 0, 0, 0, a)), iron = [];
    for (const z of [-.68, .68]) { const tube = pts => xf(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], z))), 24, .018, 7), 0, 0, 0); iron.push(tube([[.3, 0], [.26, .2], [.29, .4], [.1, .42], [-.14, .41], [-.24, .6], [-.32, .92]]), tube([[-.36, 0], [-.27, .18], [-.14, .41]]), tube([[.28, .41], [.33, .56], [.24, .66], [.0, .64], [-.24, .62]]), tube([[.27, .16], [.05, .27], [-.27, .17]])); }
    inst(merge(slats), pbr('weathered_brown_planks', .5, 1.5, { color: 0x9fbf98 }), benches); inst(merge(iron), cast, benches);
    const bins = benches.map(p => ({ ...p, x: p.x + Math.sin(p.th) * 1.5, z: p.z + Math.cos(p.th) * 1.5 })).map(p => ({ ...p, y: T.heightAt(p.x, p.z, p.i) - .04 })); // concrete urn beside each bench
    inst(new THREE.LatheGeometry([[0, 0], [.13, 0], [.15, .06], [.1, .12], [.2, .4], [.24, .58], [.21, .6], [.17, .4], [0, .36]].map(p => new THREE.Vector2(...p)), 18), pbr('concrete_floor_worn_001', 2, 1, { color: 0xfff6e4 }), bins);
  }
  if (cold) { // snow on all of it
    const W_ = snowMaterial(); inst(xf(pillow(.33, .15, .33), 0, 3.84, 0), W_, lamps); inst(merge([xf(pillow(.5, .13, 1.76, 2), .05, .47, 0), xf(pillow(.1, .09, 1.72, 5), -.29, .9, 0)]), W_, benches);
    inst(xf(pillow(.42, .17, .42, 3), 0, .57, 0), W_, benches.map(p => ({ ...p, x: p.x + Math.sin(p.th) * 1.5, z: p.z + Math.cos(p.th) * 1.5 })).map(p => ({ ...p, y: T.heightAt(p.x, p.z, p.i) - .04 })));
    inst(pillow(.75, .16, .75, 4), W_, [...lamps, ...benches].map(p => ({ ...p, y: p.y - .02 })), false);
  }
  // start and finish gates: rough poles, a hand-lettered sheet, bunting
  const flags = [];
  const gate = (s, text, checker) => {
    const i = Math.round(s / STEP), g = new THREE.Group(); g.position.set(T.px[i], T.H[i], T.pz[i]); g.rotation.y = T.headingAt(i); scene.add(g); const y5 = profile(5.6, s);
    for (const x of [-5.6, 5.6]) { mesh(cyl(.055, .08, 4.3, 12), M.beam, x, 2.1 + y5, 0, g).rotation.z = (x > 0 ? 1 : -1) * .02; mesh(cyl(.03, .035, 2.4, 8), M.beam, x + Math.sign(x) * .62, 1.05 + y5, 0, g).rotation.z = Math.sign(x) * .5; }
    const bg = new THREE.PlaneGeometry(10.9, 1.15, 40, 4), p = bg.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 5.45; p.setY(k, p.getY(k) - .16 * (1 - u * u)); p.setZ(k, Math.sin(u * 9) * .05 + Math.sin(u * 23 + p.getY(k) * 3) * .018); } bg.computeVertexNormals();
    if (cold) for (const x of [-5.6, 5.6]) mesh(pillow(.2, .1, .2), snowMaterial(), x - Math.sign(x) * .04, 4.25 + y5, 0, g);
    const b = mesh(bg, new THREE.MeshStandardMaterial({ map: bannerTex(text, checker), normalMap: tex.hessian_230.nor, normalScale: new THREE.Vector2(.3, .3), roughness: .95 }), 0, 3.62, 0, g); b.rotation.y = Math.PI;
    const rg = bg.clone(), ru = rg.attributes.uv, rm = b.material.clone(); for (let k = 0; k < ru.count; k++) ru.setX(k, 1 - ru.getX(k)); rm.side = THREE.BackSide; mesh(rg, rm, 0, 0, 0, b); // lettered on the other side too
    for (const [z0, z1] of [[0, 9], [0, -9]]) for (const sd of [-1, 1]) for (let k = 0; k < 16; k++) { const t = (k + .5) / 16; flags.push({ x: g.position.x + T.sx[i] * sd * 5.6 + T.tx[i] * lerp(z0, z1, t), z: g.position.z + T.sz[i] * sd * 5.6 + T.tz[i] * lerp(z0, z1, t), y: T.heightAt(g.position.x + T.tx[i] * lerp(z0, z1, t), g.position.z + T.tz[i] * lerp(z0, z1, t), i) + y5 + lerp(4, 1.7, t) - Math.sin(t * Math.PI) * .5, r: T.headingAt(i), k }); }
  };
  gate(T.pre, 'STARTS', false); gate(T.finishS, 'FINIŠS', true);
  { const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.16, 0, 0, .16, 0, -.34, 0], 3)); fg.computeVertexNormals(); const im = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 }), flags.length); const cs = ['#c8102e', '#ece6d8', '#ffc928', '#1f4fbf', '#2c7a4b']; flags.forEach((f, i) => { im.setMatrixAt(i, m4.compose(V(f.x, f.y, f.z), q4.setFromEuler(e4.set(0, f.r, (hash2(i, 1) - .5) * .6)), V(1, 1, 1))); im.setColorAt(i, col.set(cs[f.k % 5])); }); im.castShadow = true; im.frustumCulled = false; scene.add(im); }
  { // straw bales across the run-out
    const straw = new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#a98a45'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4200; i++) { g.strokeStyle = `hsl(${40 + Math.random() * 10},${40 + Math.random() * 25}%,${32 + Math.random() * 42}%)`; g.lineWidth = .8 + Math.random() * 1.4; const x = Math.random() * w, y = Math.random() * h, a = (Math.random() - .5) * 1.1, l = 8 + Math.random() * 26; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }, true) });
    const i = N - 3, g = new THREE.Group(); g.position.set(T.px[i], T.H[i], T.pz[i]); g.rotation.y = T.headingAt(i); scene.add(g); const bg = rbox(1.08, .5, .55, .05);
    for (let x = -7; x <= 7; x += 1.12) for (let k = 0; k < (Math.abs(x) < 4 ? 1 : 2); k++) { const b = mesh(bg, straw, x + k * .4, .27 + k * .48 + (Math.abs(x) > 4.4 ? .1 : 0), 0, g); b.rotation.y = (rnd() - .5) * .22; for (const o of [-.28, .28]) mesh(rbox(.018, .515, .565, .004), M.rope, o, 0, 0, b); if (cold && (k || Math.abs(x) < 4)) mesh(pillow(1.1, .15, .6, x), snowMaterial(), 0, .24, 0, b); }
  }
  if (cold) { // no kvass now: the New Year's tree stands there, and the children have been building
    const spot_ = (s, d) => { const i = Math.round(s / STEP), x = T.px[i] + T.sx[i] * d, z = T.pz[i] + T.sz[i] * d; return { x, z, y: floor(x, z, i) - .04, ry: T.headingAt(i) + Math.PI }; };
    const at_ = spot_(T.finishS + 9, -8.2); W_tree = newYearTree(scene, at_, 6.4, newYearSpruce(6.4, at_)); snowman(scene, { ...spot_(T.finishS + 6, 7.4), ry: spot_(T.finishS + 6, 7.4).ry - .5 }, 0); snowman(scene, { ...spot_(T.pre + 10, -6.9), ry: spot_(T.pre + 10, -6.9).ry + .5 }, 1);
    const mid = T.pre + hill.length * .5 + 7; snowman(scene, { ...spot_(mid, 6.7), ry: spot_(mid, 6.7).ry - .7 }, 2);
  }
  if (!cold) { // a yellow kvass barrel by the finish
    const i = Math.round((T.finishS + 7) / STEP), g = new THREE.Group(), d = -7.6; g.position.set(T.px[i] + T.sx[i] * d, T.H[i] + profile(d, i * STEP), T.pz[i] + T.sz[i] * d); g.rotation.y = T.headingAt(i) + Math.PI / 2 + .12; scene.add(g);
    const body = new THREE.MeshPhysicalMaterial({ roughness: .42, clearcoat: .5, map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#e0a21a'; c.fillRect(0, 0, w, h); for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(80,45,10,${Math.random() * .12})`; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 2 + Math.random() * 60); } }) });
    mesh(new THREE.CylinderGeometry(.62, .62, 1.9, 40, 1), body, 0, 1.12, 0, g).rotation.z = Math.PI / 2;
    const word = new THREE.MeshStandardMaterial({ transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#8f1a1a'; c.font = '900 330px Impact, "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('KVASS', w / 2, h / 2 + 10, w - 60); }) });
    for (const sd of [1, -1]) { // lettering wrapped on each flank
      const pg = new THREE.PlaneGeometry(1.5, 1, 1, 14), p = pg.attributes.position; for (let k = 0; k < p.count; k++) { const a = p.getY(k) * 1.15 + .1; p.setXYZ(k, p.getX(k), Math.sin(a) * .624, Math.cos(a) * .624); } pg.computeVertexNormals(); const l = mesh(pg, word, 0, 1.12, 0, g); l.castShadow = false; if (sd < 0) l.rotation.y = Math.PI; }
    for (const x of [-.95, .95]) { const c = mesh(new THREE.SphereGeometry(.62, 32, 16), body, x, 1.12, 0, g); c.scale.set(.25, 1, 1); mesh(new THREE.TorusGeometry(.625, .02, 8, 40), M.iron, x, 1.12, 0, g).rotation.y = Math.PI / 2; }
    for (const z of [-.66, .66]) { const w = mesh(new THREE.TorusGeometry(.25, .085, 12, 30), new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: .9 }), -.1, .33, z, g); mesh(cyl(.18, .18, .07, 20), M.iron, -.1, .33, z, g).rotation.x = Math.PI / 2; } mesh(rbox(2.7, .07, .07), M.iron, .4, .46, 0, g); mesh(cyl(.025, .025, .5, 8), M.iron, 1.65, .24, 0, g);
  }
  // ---- the block came to watch
  const crowd = [], hats = ['cap', 'knit', 'none', 'cap', 'none', 'helmet'], tees = [['#c8102e', '#ece6d8'], ['#2b5c9e', '#ece6d8'], ['#e2b33a', '#2c4a7a'], ['#3f7d52', '#ece6d8'], ['#d9d2c0', '#a02c2c'], ['#7d4a86', '#e9d8a6']];
  const inTree = (s, d) => { const a = s / STEP, i = clamp(a | 0, 0, N - 2), f = F[i + EXT], x = f.x + f.sx * d + f.tx * (a - i) * STEP, z = f.z + f.sz * d + f.tz * (a - i) * STEP; return scen.trees.some(t => Math.hypot(t.x - x, t.z - z) < t.r + .4) || crowd.some(({ kid: { group: { position: q } } }) => Math.hypot(q.x - x, q.z - z) < .6); };
  let girls = 0; const spect = (s, d, k) => { for (let q = 1; q < 16 && inTree(s, d); q++) s += (q % 2 ? q : -q) * .25; /* a step along, if there is a tree there, or somebody */ const a = s / STEP, i = clamp(a | 0, 0, N - 2), f = F[i + EXT], x = f.x + f.sx * d + f.tx * (a - i) * STEP, z = f.z + f.sz * d + f.tz * (a - i) * STEP, t = tees[k % 6], kid = makeKid({ a: t[0], b: t[1], hat: hats[(k * 7 + 2) % 6], seed: k + 20, girl: k % 3 === 1, driver: people[k * 7 % people.length], top: ['flannel', 'tee', 'knit', 'tee', 'knit', 'flannel', 'tee'][k % 7], knit: ['star', 'stripes', 'plain', 'zigzag'][k % 4], lite: true, stands: true, ...(isGirl({ driver: people[k * 7 % people.length] }) && { top: ['dress', 'overalls', 'dress', 'cardigan', 'dress'][girls++ % 5], ribbon: ['bows', 'band'][k % 2], socks: ['none', 'stripes', 'star'][k % 3], shoes: k % 4 ? 'keds' : 'sandals', beads: k % 3 === 0 }), ...(cold && { winter: true, top: (isGirl({ driver: people[k * 7 % people.length] }) ? ['coat', 'puffer', 'ski', 'coat', 'sheep'] : ['puffer', 'sheep', 'nordic', 'ski', 'puffer'])[k % 5], hat: ['knit', 'ushanka', 'knit', 'knit', 'ushanka'][k * 3 % 5], scarf: 'yes', boots: k % 3 ? 'felt' : 'moon', socks: 'none', beads: false }) }); kid.group.position.set(x, T.heightAt(x, z, i) + .79, z); kid.group.rotation.y = Math.atan2(-f.sx * d, -f.sz * d) + (rnd() - .5) * .9; const sc = .92 + rnd() * .16; kid.group.scale.setScalar(sc); kid.group.position.y -= .79 * (1 - sc); scene.add(kid.group); crowd.push({ kid, ph: rnd() * 6, wild: rnd(), s, i, look: 0 }); };
  let ck = 0; for (const [s0, n] of [[T.pre + 1, 5], [T.finishS - 3, 7], [T.pre + hill.length * .5, 3]]) for (let i = 0; i < n; i++) { const sd = i % 2 ? 1 : -1; spect(s0 + i * 1.5 + rnd(), sd * (6.4 + rnd() * 1.6), ck++); }

  // ---- far away: the city
  const w = VIEW.wide, far = 1250, cityYaw = T.headingAt(N - 1), cg = new THREE.CylinderGeometry(far, far, far * (VIEW.high - VIEW.low), 64, 1, true, cityYaw - w / 2, w); cg.attributes.uv.array.forEach((v, i, a) => { if (!(i & 1)) a[i] = 1 - v; }); // seen from inside; Old Town lines up with the finishing straight
  const city = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.5), transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.BackSide, fog: false, depthWrite: false })); city.renderOrder = -5; city.frustumCulled = false; scene.add(city);
  const citySun = Math.sin(sunYaw - cityYaw) > 0 ? -1 : 1, drawCity = () => { const t = drawRiga(W, citySun, horizon, look.elev < 30 ? 1 : 0, cold, look.night); if (city.material.map !== t) { city.material.map = t; city.material.needsUpdate = true; } };
  const birds = []; for (let i = 0; i < 9; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .16, 0, 0, -.12, -.42, 0, -.08, 0, 0, .16, .42, 0, -.08, 0, 0, -.12], 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x1b2026, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m); birds.push({ m, r: 16 + i * 3.7, w: .32 + (i % 4) * .07, h: 17 + (i * 5) % 9, ph: i * 1.9 }); }
  scene.add(cold ? snowfall(2600, 24) : motes(500, 26, 26, .5));

  // minimap
  let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity; for (let i = 0; i < N; i++) { mnx = Math.min(mnx, T.px[i]); mxx = Math.max(mxx, T.px[i]); mnz = Math.min(mnz, T.pz[i]); mxz = Math.max(mxz, T.pz[i]); }
  const span = Math.max(mxx - mnx, mxz - mnz) * 1.12, cx = (mnx + mxx) / 2, cz = (mnz + mxz) / 2, map = (x, z) => [150 - (x - cx) / span * 300, 150 - (z - cz) / span * 300]; // forward is up the map

  const dir = V(), hand = V(), P = { handL: V(), handR: V(), footL: V(.11, -.755, .02), footR: V(-.11, -.755, -.02), toe: V(0, 0, 1), kneeUp: 0, kneeFwd: 1, kneeOut: .1 }, c = V(), right = V(), up = V();
  const W = {
    hill, T, scen, scene, sky, sun, map, tree: W_tree,
    /** How the camera sees it, for renderFrame. */
    film: cold ? { exposure: 1.42, bloom: .13, rays: .5, cool: 1 } : {},
    /** How far the drawn ground sits above the simulated one at track position (s, d). */
    /** The height of the drawn ground at x, z; i: a track sample near there. */
    floor,
    lift(s, d) { const a = s / STEP + EXT, i = Math.min(F.length - 2, a | 0); return lerp(lift(i, d), lift(i + 1, d), a - i); },
    activate() { U.uSunDir.value.copy(sunDir); U.uSunGlow.value.copy(glow); this.applyQuality(); drawCity(); field.last.set(1e9, 0, 0); },
    applyQuality() { grass.setDensity(quality.q.grass); const n = quality.q.shadow; if (sun.shadow.mapSize.x !== n) { sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; } },
    /** focus: where the race leader-of-attention is; t: seconds */
    update(camera, focus, t) {
      U.uEye.value.copy(camera.position); sky.position.copy(camera.position); city.position.copy(camera.position); city.position.y += far * (VIEW.high + VIEW.low) / 2; camera.getWorldDirection(dir); field.update(camera.position, dir, quality.tier === 'low' ? 22 : 42); grass.update(camera.position, quality.q);
      // the shadow box sits ahead of the camera and moves in whole texels, so edges don't crawl
      const dl = Math.hypot(dir.x, dir.z) || 1; c.set(camera.position.x + dir.x / dl * 34, focus.y, camera.position.z + dir.z / dl * 34); right.set(-sunDir.z, 0, sunDir.x).normalize(); up.crossVectors(sunDir, right).normalize(); const tx = 92 / quality.q.shadow, a = c.dot(right), b = c.dot(up);
      c.addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up, Math.round(b / tx) * tx - b); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, 130);
      for (const k of crowd) { const g = k.kid.group, d = Math.hypot(g.position.x - camera.position.x, g.position.z - camera.position.z); g.visible = d < 110; if (d > 60) { if (k.posed) continue; } k.posed = true;
        const ex = clamp(1.3 - Math.hypot(g.position.x - focus.x, g.position.z - focus.z) / 26, k.wild * .25, 1), w = Math.sin(t * (6 + k.wild * 4) + k.ph), hop = Math.abs(Math.sin(t * 5.5 + k.ph)) * .07 * ex * (k.wild > .4 ? 1 : 0); if (!k.stand) { P.footL.set(.11, -.755, .02); P.footR.set(-.11, -.755, -.02); P.handL.set(.2, -.13, .05); P.handR.set(-.2, -.13, .07); P.lean = P.pitch = P.look = P.twist = 0; setDown(k.kid, P, (x, z) => floor(x, z, k.i), [0, 0], { flat: true }); k.stand = { y: g.position.y, L: P.footL.y, R: P.footR.y, toe: P.toe.clone(), sole: P.sole.clone() }; } g.position.y = k.stand.y + hop;
        P.handL.set(lerp(.2, .24 + w * .1, ex), lerp(-.13, .74, ex), lerp(.05, .06, ex)); P.handR.set(-lerp(.2, .22 - w * .1, k.wild > .5 ? ex : 0), lerp(-.13, .72, k.wild > .5 ? ex : 0), .07); P.footL.y = k.stand.L - hop * .3; P.footR.y = k.stand.R - hop * .3; P.toe.copy(k.stand.toe); P.sole = (P.flat ||= V()).copy(k.stand.sole); P.lean = w * .05 * ex; P.pitch = .03; let yaw = Math.atan2(focus.x - g.position.x, focus.z - g.position.z) - g.rotation.y; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); P.look = clamp(yaw, -1.1, 1.1); P.twist = P.look * .25; k.kid.pose(P); }
      for (const b of birds) { const a = t * b.w + b.ph; b.m.position.set(focus.x + dir.x / dl * 45 + Math.cos(a) * b.r, focus.y + b.h + Math.sin(a * 2.3) * 2, focus.z + dir.z / dl * 45 + Math.sin(a) * b.r); b.m.rotation.set(0, -a, .35); const f = Math.sin(t * 11 + b.ph) * .2 * (Math.sin(t * .8 + b.ph) > -.2 ? 1 : .15), p = b.m.geometry.attributes.position; p.setY(2, f); p.setY(4, f); p.needsUpdate = true; }
    },
  };
  worlds[key] = W; return W;
}

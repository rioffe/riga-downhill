// Trees, bushes, grass and flowers: procedural geometry, painted leaf sprites, wind, translucent light.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, clamp, lerp, TRUNK, RING, trunkAt } from './sim.js';
import { tex, canvasTex, tiled } from './assets.js';
import { U, NOISE } from './render.js';

const WIND = /* glsl */`
uniform float uTime;
vec2 windAt(vec2 p){ float g = .55 + .45 * sin(uTime * .37 + p.x * .021 + p.y * .017);
  return g * vec2(sin(uTime * 1.25 + p.x * .11 + p.y * .07) + .5, .6 * sin(uTime * 1.6 + p.y * .13)); }
`;
// Sun shining through leaves: wrapped diffuse plus a yellow-green transmitted lobe (receives shadows like direct light).
const LEAF_LIGHT = /* glsl */`
void RE_Direct_Leaf(const in IncidentLight dl, const in vec3 gp, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r){
  float w = saturate(dot(n, dl.direction) * .65 + .35);
  float tr = pow(saturate(dot(v, -dl.direction)), 4.) * 1.7 + .3;
  r.directDiffuse += dl.color * BRDF_Lambert(m.diffuseColor) * w;
  r.directDiffuse += dl.color * BRDF_Lambert(m.diffuseColor * vec3(1.45, 1.5, .5)) * tr;
  vec3 h = normalize(dl.direction + v); r.directSpecular += dl.color * pow(saturate(dot(n, h)), 24.) * .018;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Leaf
`;
const FROST_LIGHT = LEAF_LIGHT.replace('vec3(1.45, 1.5, .5)', 'vec3(1.25, 1.05, .95)'); // rime lets the light through as it is, a little warm

// ---------------------------------------------------------------- leaf sprites
// Four sprites in a 2x2 atlas: 0 birch, 1 linden, 2 pine, 3 spruce.
const atlases = {};
function leafAtlas(frost) {
  if (atlases[!!frost]) return atlases[!!frost]; let atlas;
  const S = 1024, H = S / 2, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true }), rnd = mulberry32(5);
  const leaf = (x, y, len, wid, a, col, vein) => {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(wid, len * .15, wid * .9, len * .6, 0, len); g.bezierCurveTo(-wid * .9, len * .6, -wid, len * .15, 0, 0); g.fill();
    g.fillStyle = 'rgba(0,20,0,.16)'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(wid, len * .15, wid * .9, len * .6, 0, len); g.fill();
    g.strokeStyle = vein; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -4); g.lineTo(0, len * .94); g.stroke(); g.restore();
  };
  let cellAt = [0, 0]; const cell = (cx, cy, fn) => { cellAt = [cx, cy]; g.save(); g.beginPath(); g.rect(cx * H, cy * H, H, H); g.clip(); g.translate(cx * H, cy * H); fn(); g.restore(); };
  const twigs = (n, len, spread, col, steps, fn) => {
    for (let i = 0; i < n; i++) {
      let x = H / 2, y = H * .04, a = (i / (n - 1 || 1) - .5) * spread + (rnd() - .5) * .3;
      g.strokeStyle = col; g.lineWidth = 3;
      for (let j = 0; j < steps; j++) {
        const nx = x + Math.sin(a) * len / steps, ny = y + Math.cos(a) * len / steps;
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (rnd() - .5) * .22; fn(x, y, a, j / steps);
      }
    }
  };
  const green = (h, s, l) => `hsl(${h + (rnd() - .5) * 16},${s + (rnd() - .5) * 14}%,${l + (rnd() - .5) * 16}%)`;
  const deciduous = (n, size, w, h, s, l, steps) => () => twigs(n, H * .84, 2.1, '#5b4630', steps, (x, y, a, t) => {
    for (const k of [-1, 1]) if (rnd() < .93) leaf(x, y, size * (.7 + rnd() * .6), size * w, -a + k * (.7 + rnd() * .7), green(h, s, l), 'rgba(225,235,160,.35)');
  });
  // in winter: bare twigs, every one of them furred with rime; and needles with snow lying on them
  const rime = (n, len, spread, steps, fine) => () => {
    const lines = [], grow = (x, y, a, l, d) => { for (let j = 0; j < (d ? 9 : 5); j++) { const s = l / (d ? 9 : 5), nx = x + Math.sin(a) * s, ny = y + Math.cos(a) * s; lines.push([x, y, nx, ny, d]); x = nx; y = ny; a += (rnd() - .5) * .3; if (d && rnd() < fine) for (const k of [-1, 1]) grow(x, y, a + k * (.5 + rnd() * .4), l * (.24 + rnd() * .2), d - 1); } };
    for (let i = 0; i < n; i++) grow(H / 2, H * .03, (i / (n - 1) - .5) * spread + (rnd() - .5) * .2, len * (.8 + rnd() * .25), 2);
    g.lineCap = 'round'; for (const [w, col] of [[[2.6, 3.4, 4.4], 'rgba(205,220,238,.95)'], [[1.5, 2, 2.8], '#fbfdff']]) for (const [x, y, X, Y, d] of lines) { g.strokeStyle = col; g.lineWidth = w[d]; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); }
    for (const [x, y, X, Y, d] of lines) if (d) { g.strokeStyle = 'rgba(84,66,58,.75)'; g.lineWidth = d * .9; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(X + 1, Y); g.stroke(); }
    for (let i = 0; i < 260; i++) { const q = lines[rnd() * lines.length | 0]; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(q[2] + (rnd() - .5) * 8, q[3] + (rnd() - .5) * 8, 1 + rnd() * 1.8, 0, 7); g.fill(); }
  };
  const snowy = draw => () => { draw(); for (let i = 0; i < 34; i++) { const x = H * (.16 + rnd() * .68), y = H * (.16 + rnd() * .66), w = 16 + rnd() * 34; if (g.getImageData(cellAt[0] * H + x | 0, cellAt[1] * H + y | 0, 1, 1).data[3] < 90) continue; for (let k = 0; k < 6; k++) { g.fillStyle = k < 2 ? 'rgba(196,212,234,.95)' : '#fbfdff'; g.beginPath(); g.ellipse(x + (rnd() - .5) * w, y + (rnd() - .5) * w * .5 + (k < 2 ? 4 : 0), w * (.2 + rnd() * .22), w * (.12 + rnd() * .14), rnd() * 3, 0, 7); g.fill(); } } };
  if (frost) { cell(0, 0, rime(4, H * .88, 1.7, 9, .5)); cell(1, 0, rime(4, H * .84, 1.9, 9, .46)); }
  else cell(0, 0, deciduous(10, 27, .4, 84, 48, 41, 22));
  if (!frost) cell(1, 0, deciduous(8, 38, .5, 96, 44, 35, 18));
  const needles = (n, spread, len, h, s, l) => () => twigs(n, H * .8, spread, '#6a4b30', 14, (x, y, a) => {
    for (let k = 0; k < 26; k++) {
      const b = -a + (rnd() - .5) * 2.3, L = len * (.7 + rnd() * .5); g.strokeStyle = green(h, s, l); g.lineWidth = 2 + rnd() * 1.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(-b) * L, y + Math.cos(b) * L); g.stroke();
    }
  });
  const soft = frost ? snowy : f => f; cell(0, 1, soft(needles(7, 2.4, 66, frost ? 128 : 108, frost ? 22 : 30, 34)));
  cell(1, 1, soft(needles(5, 1.5, 34, frost ? 142 : 124, frost ? 22 : 30, frost ? 23 : 25)));
  // Bleed leaf colour into the transparent texels so mipmaps don't grow dark or white fringes.
  const d = g.getImageData(0, 0, S, S), out = new Uint8Array(d.data.length), avg = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
  const q = (x, y) => (y >= H ? 2 : 0) + (x >= H ? 1 : 0);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (y * S + x) * 4; if (d.data[o + 3] > 200) { const m = avg[q(x, y)]; m[0] += d.data[o]; m[1] += d.data[o + 1]; m[2] += d.data[o + 2]; m[3]++; } }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4, a = d.data[o + 3] / 255, m = avg[q(x, y)];
    for (let k = 0; k < 3; k++) out[o + k] = lerp(m[k] / m[3], d.data[o + k], a);
    out[o + 3] = d.data[o + 3];
  }
  atlas = new THREE.DataTexture(out, S, S, THREE.RGBAFormat);
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.anisotropy = 4; atlas.needsUpdate = true;
  return atlases[!!frost] = atlas;
}

// Detail morph: well before the swap to the simple model, the extra leaves and twigs shrink into their stems
// and the remaining leaves grow, so both models look identical at the moment they are exchanged.
const SWAY = /* glsl */`
#ifdef USE_INSTANCING
  vec3 wo = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float eyeD = distance(wo.xz, uEye.xz), mk = smoothstep(uMorph.x, uMorph.y, eyeD);
  transformed = aMorph.xyz + (transformed - aMorph.xyz) * (1. + aMorph.w * mk); vec2 wd = windAt(wo.xz);
  float wh = max(0., position.y) / uTall; transformed.xz += wd * wh * wh * uSway;
  #ifdef LEAFY
    float ph = uTime * 2.8 + position.x * 5. + position.z * 4. + wo.x; transformed += vec3(sin(ph), sin(ph * 1.3) * .7, cos(ph * .9)) * .035 * aFlut * (1. - smoothstep(12., 40., eyeD));
  #endif
#endif`;
function swayPatch(s, tall, sway, leafy) {
  Object.assign(s.uniforms, U, { uTall: { value: tall }, uSway: { value: sway } });
  s.vertexShader = (leafy ? '#define LEAFY\nattribute float aFlut;\n' : '') + 'attribute vec4 aMorph; uniform vec3 uEye; uniform vec2 uMorph; uniform float uTall, uSway;\n' + WIND + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + SWAY);
}
// Alpha-to-coverage edges; alpha is boosted with distance so far crowns stay full.
const leafAlpha = '#include <map_fragment>\n vec2 lt = vMapUv * 1024.; float lod = max(0., .5 * log2(max(dot(dFdx(lt), dFdx(lt)), dot(dFdy(lt), dFdy(lt))))); diffuseColor.a *= 1. + min(lod, 4.) * .28;';

function leafMaterial(tall, sway, a2c, frost, reach, much = .42) {
  const m = new THREE.MeshStandardMaterial({ map: leafAtlas(frost), vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, alphaTest: frost ? 0.3 : 0.35, alphaToCoverage: a2c, envMapIntensity: frost ? 1.0 : 1.35 });
  m.onBeforeCompile = s => {
    swayPatch(s, tall, sway, true);
    s.fragmentShader = 'uniform float uMSAA;\n' + s.fragmentShader.replace('#include <map_fragment>', leafAlpha)
      .replace('#include <alphatest_fragment>', 'float lcov = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 1e-3) + .5, 0., 1.); lcov = mix(lcov, clamp(diffuseColor.a, 0., 1.), smoothstep(1.5, 3.5, lod)); if (lcov < mix(.5, .02, uMSAA)) discard;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + (frost ? FROST_LIGHT : LEAF_LIGHT))
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = lcov;');
    if (frost) { s.vertexShader = 'varying float vUpness;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vUpness = ' + (reach ? `.27 + ${much.toFixed(2)} * smoothstep(.35, 1.05, length(position.xz) / (${(reach * .9).toFixed(3)} * pow(max(0., 1. - position.y / ${tall.toFixed(1)}), .85) + .3)) + .1 * sin(position.x * 5. + position.y * 7.) * sin(position.z * 6. - position.y * 3.)` : 'normal.y') + ';'); s.fragmentShader = 'varying float vUpness;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84, .89, .97), smoothstep(.45, .95, vUpness) * .8);'); } // snow on what looks up; on a cone (reach: its longest bough) along the ends of the boughs, as much at the foot as at the top
  };
  m.customProgramCacheKey = () => 'leaf' + !!frost + (reach ? [reach, tall, much] : '');
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafAtlas(frost), alphaTest: 0.4, side: THREE.DoubleSide });
  depth.onBeforeCompile = s => { swayPatch(s, tall, sway, true); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', leafAlpha); };
  depth.customProgramCacheKey = () => 'leafdepth';
  return [m, depth];
}

let birchBark;
function barkMaterial(kind, tall, sway, frost) {
  birchBark ||= canvasTex(512, 1024, (g, w, h) => {
    const r = mulberry32(3); g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = 185 + r() * 60; g.fillStyle = `rgba(${v},${v - 5},${v - 16},.35)`; g.fillRect(r() * w, r() * h, 20 + r() * 110, 1 + r() * 5); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(52,44,38,${.35 + r() * .5})`; g.fillRect(r() * w, r() * h, 8 + r() * 46, 1 + r() * 3); }
    for (let i = 0; i < 26; i++) { // dark diamond scars where branches fell off
      const x = r() * w, y = r() * h, a = 14 + r() * 40, b = 8 + r() * 22; g.fillStyle = 'rgba(28,24,22,.88)';
      g.beginPath(); g.moveTo(x - a, y); g.quadraticCurveTo(x, y - b * .4, x, y - b); g.quadraticCurveTo(x, y - b * .4, x + a, y); g.quadraticCurveTo(x, y + b * .3, x, y + b * .7); g.quadraticCurveTo(x, y + b * .3, x - a, y); g.fill();
    }
  }, true);
  const m = kind === 'birch' ? new THREE.MeshStandardMaterial({ map: birchBark, normalMap: tiled(tex.pine_bark.nor, 1, 1), normalScale: new THREE.Vector2(.25, .25), roughness: .8, vertexColors: true })
    : new THREE.MeshStandardMaterial({ map: tex.pine_bark.diff, normalMap: tex.pine_bark.nor, normalScale: new THREE.Vector2(1.3, 1.3), roughness: .95, vertexColors: true });
  const patch = s => swayPatch(s, tall, sway, false); m.onBeforeCompile = !frost ? patch : s => { // snow blown on to one side of the trunk, and lying along the boughs
    patch(s); s.vertexShader = 'varying vec3 vWN, vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vWP = (instanceMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 vWN, vWP;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n = normalize(vWN); float a = fbm(vec2(atan(n.x, n.z) * 2.6 + vWP.x, vWP.y * 1.9)), side = dot(n, normalize(vec3(.75, .15, .5))); float w = max(smoothstep(.2, .65, n.y), smoothstep(.72, .98, side + (a - .5) * 1.1) * .95); diffuseColor.rgb = mix(diffuseColor.rgb * .9, vec3(.86, .9, .97), w); }`);
  }; m.customProgramCacheKey = () => 'bark' + !!frost;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = patch; depth.customProgramCacheKey = () => 'barkdepth';
  return [m, depth];
}

// ---------------------------------------------------------------- tree geometry
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function tube(pts, radii, seg, uvScale, colorAt, extra) {
  const mor = [], pos = [], nor = [], uv = [], col = [], idx = [], t = V(), a = V(), b = V(), ref = V(1, 0, .001).normalize(); let v = 0;
  for (let i = 0; i < pts.length; i++) {
    t.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    a.crossVectors(t, Math.abs(t.x) > .9 ? V(0, 0, 1) : ref).normalize(); b.crossVectors(t, a);
    if (i) v += pts[i].distanceTo(pts[i - 1]);
    const c = colorAt(pts[i], i / (pts.length - 1));
    for (let j = 0; j <= seg; j++) {
      const an = j / seg * Math.PI * 2, cx = Math.cos(an), sx = Math.sin(an), nx = a.x * cx + b.x * sx, ny = a.y * cx + b.y * sx, nz = a.z * cx + b.z * sx;
      pos.push(pts[i].x + nx * radii[i], pts[i].y + ny * radii[i], pts[i].z + nz * radii[i]); mor.push(pts[i].x, pts[i].y, pts[i].z, extra ? -1 : 0); nor.push(nx, ny, nz); uv.push(j / seg * uvScale[0], v * uvScale[1]); col.push(...c);
      if (i && j) { const o = i * (seg + 1) + j; idx.push(o - seg - 2, o - seg - 1, o - 1, o - 1, o - seg - 1, o); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aMorph', new THREE.Float32BufferAttribute(mor, 4)); g.setIndex(idx); return g;
}
/** cards: [{p, dir, size, cell, ao}] hanging from p along dir; normals bend away from the crown's middle so it shades as one volume. */
function cardGeometry(cards, center, rnd) { // c.keep: growth of cards that survive in the simple model, or -1
  const mor = [], pos = [], nor = [], uv = [], col = [], fl = [], idx = [], side = V(), n = V(), p = V();
  for (const c of cards) {
    const d = c.dir.clone().normalize(), q = c.rnd ||= Array.from({ length: 9 }, rnd); side.set(q[0] - .5, (q[1] - .5) * .5, q[2] - .5).cross(d).normalize();
    const face = V().crossVectors(side, d), o = pos.length / 3, u0 = (c.cell & 1) * .5, v0 = (c.cell >> 1) * .5;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) {
      p.copy(c.p).addScaledVector(d, c.size * j / 2).addScaledVector(side, (i - .5) * c.size).addScaledVector(face, (j === 1 ? .12 : 0) * c.size);
      n.copy(p).sub(center); n.y *= .8; n.normalize().addScaledVector(face, (q[3 + j * 2 + i] - .5) * .5).add(V(0, .25, 0)).normalize();
      pos.push(p.x, p.y, p.z); mor.push(c.p.x, c.p.y, c.p.z, c.keep); nor.push(n.x, n.y, n.z); uv.push(u0 + .004 + i * .492, v0 + .004 + j * .246); col.push(c.ao, c.ao, c.ao); fl.push(.4 + j * .5);
    }
    idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4, o + 4, o + 3, o + 5);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3], ['aFlut', fl, 1], ['aMorph', mor, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
  g.setIndex(idx); return g;
}

const SPECIES = {
  birch: { ...TRUNK.birch, n: 34, from: .24, len: h => 2.5 * Math.sin(Math.PI * Math.pow(1 - h, .75)) + .45, up: .75, droop: .85, cell: 0, card: .95, per: 7, sway: .5, bend: .5, uv: [1, .28] },
  linden: { ...TRUNK.linden, n: 36, from: .2, len: h => 3.3 * Math.sin(Math.PI * Math.pow(1 - h, .62)) + .5, up: .6, droop: .3, cell: 1, card: 1.2, per: 8, sway: .32, bend: .35, uv: [2, .5] },
  pine: { ...TRUNK.pine, n: 26, from: .55, len: h => 2.6 * Math.sqrt(Math.max(0, 1 - h)) + .5, up: .3, droop: -.35, cell: 2, card: 1.05, per: 8, sway: .5, bend: .45, uv: [2, .45], stubs: 9 },
  spruce: { ...TRUNK.spruce, n: 78, from: .07, len: h => 2.7 * Math.pow(1 - h, .85) + .15, up: -.22, droop: .3, cell: 3, card: 1, per: 6, sway: .3, bend: .1, uv: [2, .45] },
};
function growTree(kind, seed) {
  const S = SPECIES[kind], r = mulberry32(seed * 977 + 13), H = S.tall, bendA = r() * 6.28, bark = [], bones = [], near = [], far = [];
  const spine = t => V(Math.sin(bendA) * S.bend * Math.sin(t * 2.6) * t, t * H, Math.cos(bendA + t) * S.bend * Math.sin(t * 2.1) * t);
  const tint = kind === 'birch' ? (p, t) => { const k = p.y < 1 ? lerp(.28, 1, clamp(p.y / 1, 0, 1)) : 1; const q = t > .75 ? .7 : 1; return [k * q, k * q, k * q]; }
    : kind === 'pine' ? p => { const k = clamp((p.y - 3) / 5, 0, 1); return [lerp(1, 2.6, k), lerp(.95, 1.35, k), lerp(.9, .75, k)]; } : () => [.85, .85, .82]; // Scots pine: orange upper trunk
  const mk = (n, seg) => { const ps = [], rs = []; for (let i = 0; i <= n; i++) { const t = i / n; ps.push(spine(t)); rs.push(trunkAt(kind, t)); } return tube(ps, rs, seg, S.uv, tint); };
  bark.push(mk(1 / RING, 8)); bones.push(bark[0]);
  const center = spine((S.from + 1) / 2 + .02), golden = 2.39996;
  const add = (b) => { near.push(b); };
  for (let i = 0; i < S.n; i++) {
    const h = Math.pow((i + r() * .7) / S.n, kind === 'spruce' ? 1.15 : .95), t = lerp(S.from, .985, h), L = S.len(h) * (.75 + r() * .45), az = i * golden + r() * .7, o = spine(t);
    const dir = V(Math.cos(az), S.up + (r() - .5) * .3 + (kind === 'birch' ? h * .7 : h * .4), Math.sin(az)).normalize(), ps = [], rs = [], br = S.r * (1 - t) * .5 + .012;
    for (let j = 0; j <= 4; j++) { const q = j / 4; ps.push(o.clone().addScaledVector(dir, L * q).add(V((r() - .5) * .12 * q, -S.droop * L * .32 * q * q, (r() - .5) * .12 * q))); rs.push(br * (1.05 - q)); }
    const bt = tube(ps, rs, 4, [.5, S.uv[1]], () => kind === 'birch' ? [.32, .27, .24] : kind === 'pine' ? [1.7, 1.05, .7] : [.7, .65, .6], i % 3 !== 0); bark.push(bt); if (i % 3 === 0) bones.push(bt);
    const per = Math.max(2, Math.round(S.per * clamp(L / 2, .5, 1.3)));
    for (let k = 0; k < per; k++) {
      const q = lerp(kind === 'spruce' ? .12 : .25, 1, (k + r() * .6) / per), f = q * 4, a = Math.min(3, f | 0), p = ps[a].clone().lerp(ps[a + 1], f - a);
      const out = V(Math.cos(az) + (r() - .5) * 1.5, kind === 'pine' ? .5 + r() * .7 : kind === 'spruce' ? -.12 : .25 - S.droop * (.6 + r()), Math.sin(az) + (r() - .5) * 1.5);
      const rad = Math.hypot(p.x - o.x, p.z - o.z) / Math.max(.6, S.len(h));
      add({ p: p.add(V((r() - .5) * .3, (r() - .5) * .25, (r() - .5) * .3)), dir: out, size: S.card * (.75 + r() * .5), cell: S.cell, ao: lerp(.42, 1.05, clamp(rad * .8 + h * .3, 0, 1)) });
    }
  }
  if (S.stubs) for (let i = 0; i < S.stubs; i++) { const t = .2 + r() * .35, o = spine(t), az = r() * 6.28, l = .3 + r() * .7; bark.push(tube([o, o.clone().add(V(Math.cos(az) * l, .05, Math.sin(az) * l))], [.03, .008], 4, [.5, .4], () => [.8, .7, .65], true)); }
  near.forEach((c, i) => { c.keep = i % 3 ? -1 : .5; if (i % 3 === 0) far.push(c); });
  return { S, center, bark: mergeGeometries(bark), bones: mergeGeometries(bones), near: cardGeometry(near, center, r), far: cardGeometry(far, center, r) };
}
function growBush(seed) {
  const r = mulberry32(seed * 31 + 5), near = [], far = [];
  for (let i = 0; i < 80; i++) {
    const a = r() * 6.28, y = r(), q = Math.sqrt(1 - y * y) * (.55 + r() * .3), p = V(Math.cos(a) * q * .75, y * .65, Math.sin(a) * q * .75), c = { p, dir: V(Math.cos(a), .5 + y, Math.sin(a)), size: .55 + r() * .3, cell: 1, ao: lerp(.4, .95, y) };
    c.keep = i % 4 ? -1 : .7; near.push(c); if (i % 4 === 0) far.push(c);
  }
  const c = V(0, -.1, 0); return { S: { tall: 2, sway: .06 }, center: c, near: cardGeometry(near, c, r), far: cardGeometry(far, c, r) };
}

const LIBS = {}, GROWN = {};
function library(a2c, frost) {
  const LIB = LIBS[!!frost] ||= {}, grown = (id, f) => GROWN[id] ||= f(); if (LIB.ready) return LIB; // the same trees in both seasons
  for (const [kind, seeds] of Object.entries({ birch: [1, 2, 3, 4], linden: [5, 6], pine: [7, 8, 9], spruce: [10, 11] })) {
    const S = SPECIES[kind], [leaf, leafD] = leafMaterial(S.tall, S.sway, a2c, frost, kind === 'spruce' ? 2.7 : 0), [bark, barkD] = barkMaterial(kind, S.tall, S.sway, frost);
    LIB[kind] = seeds.map(s => ({ ...grown(kind + s, () => growTree(kind, s)), leaf, leafD, barkM: bark, barkD }));
  }
  const [leaf, leafD] = leafMaterial(2, .06, a2c, frost); LIB.bush = [1, 2, 3].map(s => ({ ...grown('bush' + s, () => growBush(s)), leaf, leafD }));
  LIB.ready = true; return LIB;
}

/** Bends whatever hangs on a tree that stands at `at` with that tree, in the same wind. */
export function swaying(m, at, tall, sway) {
  const before = m.onBeforeCompile; m.onBeforeCompile = (s, q) => {
    before.call(m, s, q); Object.assign(s.uniforms, U, { uFoot: { value: at }, uTall: { value: tall }, uSway: { value: sway } });
    s.vertexShader = 'uniform vec3 uFoot; uniform float uTall, uSway;\n' + WIND + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 hung = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        hung = instanceMatrix * hung;
      #endif
      float hw = max(0., (modelMatrix * hung).y - uFoot.y) / uTall; vec2 hd = windAt(uFoot.xz) * hw * hw * uSway; mvPosition += viewMatrix * vec4(hd.x, 0., hd.y, 0.); gl_Position = projectionMatrix * mvPosition;`);
  }; m.customProgramCacheKey = () => 'swaying' + before; return m;
}

/** The New Year's tree, `high` metres to its tip: a thick, even cone, its sprigs smaller the higher they grow, so that nothing stands round the star. radius(y) is how far its boughs reach. It sways as the others do. */
export function newYearSpruce(high, at) {
  const sway = SPECIES.spruce.sway * high / SPECIES.spruce.tall, foot = .42, wide = high * .27, r = mulberry32(1986), radius = y => wide * Math.pow(clamp((high - y) / (high - foot), 0, 1), .92) + .03, cards = [], bark = [], n = 560;
  bark.push(tube([0, .25, .5, .75, 1].map(t => V(0, t * high, 0)), [.13, .1, .07, .04, .012], 10, [2, .45], () => [.85, .85, .82]));
  for (let i = 0; i < n; i++) {
    const y = foot + (high - foot - .06) * (1 - Math.pow(1 - (i + r()) / n, .62)), R = radius(y), L = R * (.93 + r() * .12), az = i * 2.39996 + r() * .5, size = Math.min(L, lerp(.13, .56, Math.sqrt(R / wide))), fall = .3 * R, on = q => V(Math.cos(az) * L * q, y + fall * (.45 - q * q * .8 + .35 * q * q * q), Math.sin(az) * L * q); // out, down, and up again at the tip
    if (R > .25) bark.push(tube([0, .3, .6, .85].map(on), [.02, .015, .01, .004].map(w => w * (.4 + R / wide)), 4, [.5, .45], () => [.7, .65, .6], true));
    const per = Math.max(2, Math.round(L / size * 2.1)); for (let k = 0; k < per; k++) { const q = lerp(.12, 1 - size * .9 / L, k / (per - 1)), at = on(Math.max(0, q)), a = az + (r() - .5) * lerp(1.9, .9, k / (per - 1)); cards.push({ p: at, dir: V(Math.cos(a), -.22 + r() * .2, Math.sin(a)), size: size * (.9 + r() * .2), cell: 3, keep: 0, ao: lerp(.4, 1.05, k / (per - 1)) }); }
  }
  const leaves = cardGeometry(cards, V(0, high * .4, 0), r), P = leaves.attributes.position, N = leaves.attributes.normal, v = V(); // lit as a cone, not as a ball
  for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i), P.getZ(i)) || 1; v.set(P.getX(i) / d + (r() - .5) * .5, .42 + (r() - .5) * .4, P.getZ(i) / d + (r() - .5) * .5).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  const [leaf, leafD] = leafMaterial(high, sway, true, true, wide, .3), [wood, woodD] = barkMaterial('spruce', high, sway, true); // (each where it stands in the world: the wind is reckoned from there)
  const one = (geo, mat, dep) => { const m = new THREE.InstancedMesh(geo, mat, 1); m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(at.x, at.y, at.z)); m.setColorAt(0, WHITE); m.customDepthMaterial = dep; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  const dark = new THREE.Mesh(new THREE.ConeGeometry(wide * .56, high * .84, 18).translate(0, foot + .3 + high * .42, 0), new THREE.MeshStandardMaterial({ color: '#1c3322', emissive: '#1c2616', emissiveIntensity: .8, roughness: 1, envMapIntensity: .8 })); // the dark inside it, where you can't see through
  return { parts: [one(leaves, leaf, leafD), one(mergeGeometries(bark), wood, woodD)], dark, radius, foot, hang: m => swaying(m, V(at.x, at.y, at.z), high, sway) };
}

/** Draws thousands of plants with three detail levels, re-sorted around the camera as it moves. */
export class PlantField {
  /** items: {kind, variant, x, y, z, sc, rot, tint: Color, lean?} */
  constructor(scene, items, a2c, frost = false) {
    const lib = library(a2c, frost), groups = new Map(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), s = V();
    for (const t of items) {
      const vs = lib[t.kind], key = t.kind + (t.variant % vs.length);
      if (!groups.has(key)) groups.set(key, { src: vs[t.variant % vs.length], list: [] });
      t.m = new THREE.Matrix4().compose(p.set(t.x, t.y, t.z), q.setFromEuler(e.set(t.lean || 0, t.rot, (t.lean || 0) * .6)), s.set(t.sc, t.sc * (t.sy || 1), t.sc)); groups.get(key).list.push(t);
    }
    this.groups = [...groups.values()]; this.last = V(1e9, 0, 0); this.lastDir = V();
    for (const g of this.groups) {
      const im = (geo, mat, dep, shadow) => { if (!geo) return null; const m = new THREE.InstancedMesh(geo, mat, g.list.length); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(g.list.length * 3), 3); m.customDepthMaterial = dep; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
      const S = g.src; g.lod = [[S.near, S.bark, true], [S.far, S.bones, true], [S.far, S.bones, false]].map(([l, b, sh]) => [im(l, S.leaf, S.leafD, sh), im(b, S.barkM, S.barkD, sh)].filter(Boolean));
    }
  }
  update(cam, dir, near) {
    if (this.last.distanceToSquared(cam) < 6 && this.lastDir.dot(dir) > .995) return;
    this.last.copy(cam); this.lastDir.copy(dir);
    const dl = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / dl, dz = dir.z / dl;
    for (const g of this.groups) {
      const n = [0, 0, 0];
      for (const t of g.list) {
        const x = t.x - cam.x, z = t.z - cam.z, d = Math.hypot(x, z), f = x * dx + z * dz;
        if (d > 55 && f < d * .35) continue;            // behind us and too far away to throw a shadow into view
        const l = d < near ? 0 : d < 112 ? 1 : 2, k = n[l]++;
        for (const m of g.lod[l]) { m.setMatrixAt(k, t.m); if (m.material === g.src.leaf) m.setColorAt(k, t.tint); else m.setColorAt(k, WHITE); }
      }
      g.lod.forEach((ms, l) => { for (const m of ms) { m.count = n[l]; m.visible = n[l] > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } });
    }
  }
}
const WHITE = new THREE.Color(1, 1, 1);

// ---------------------------------------------------------------- grass
export const GRASS_TINT = /* glsl */`
vec3 grassTint(vec2 p){ float a = fbm(p * .045), b = vn(p * .31 + 4.); vec3 c = mix(vec3(.085, .150, .028), vec3(.150, .200, .045), a);
  return mix(c, vec3(.27, .235, .085), smoothstep(.6, .95, b * .6 + a * .55)) * (.85 + .3 * b); }
`;
function grassMaterial(flower, frost) {
  const m = new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.DoubleSide, envMapIntensity: .9, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute vec4 iPos; attribute vec3 iAux; attribute float aT; uniform float uGrassFar; varying vec3 vCol; varying float vFade;\n' + WIND + NOISE + GRASS_TINT + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'float gc = cos(iPos.w), gs = sin(iPos.w); vec3 objectNormal = normalize(vec3(normal.x * gc + normal.z * gs, normal.y + 1.6, normal.z * gc - normal.x * gs));')
      .replace('#include <begin_vertex>', `
        float gd = distance(iPos.xz, cameraPosition.xz), reach = uGrassFar * (1. - .6 * iAux.y); vFade = 1. - smoothstep(reach - 5., reach, gd); // each tuft fades in at its own distance, at full size
        float wide = ${flower ? '1.' : 'clamp(gd * .045, 1., 2.4)'}; // past 22 m blades keep their width on screen, so they don't sparkle
        vec3 q = position * vec3(iAux.x * wide, iAux.x, iAux.x * wide);
        vec3 transformed = vec3(q.x * gc + q.z * gs, q.y, q.z * gc - q.x * gs);
        transformed.xz += (windAt(iPos.xz) * .07 + .035 * vec2(sin(uTime * 3.1 + iPos.x * 2.3), cos(uTime * 2.7 + iPos.z * 2.1))) * aT * aT * iAux.x * 2.2;
        transformed += iPos.xyz;
        ${flower ? 'vec3 petal = iAux.z < .33 ? vec3(.85, .55, .02) : iAux.z < .75 ? vec3(.82, .82, .78) : vec3(.2, .25, .75); vCol = mix(vec3(.07, .13, .03), petal, step(1.5, aT));'
    : 'vCol = grassTint(iPos.xz) * mix(.38, 1.35, aT) * (.8 + .4 * fract(iAux.y * 7.)); vCol = mix(vCol, vec3(.33, .27, .11) * aT, step(.93, iAux.z) * .8);' + (frost ? 'vCol = mix(vec3(.30, .21, .10), vec3(.52, .40, .22), fract(iAux.y * 7.)) * mix(.5, 1., aT); vCol = mix(vCol, vec3(.86, .9, .97), smoothstep(.35, 1., aT + iAux.z * .5 - .25));' : '')}`);
    s.fragmentShader = 'varying vec3 vCol; varying float vFade; uniform float uMSAA;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if (vFade < mix(.5, .02, uMSAA)) discard; diffuseColor.rgb = vCol;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = vFade;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + (frost ? FROST_LIGHT : LEAF_LIGHT));
  };
  m.customProgramCacheKey = () => 'grass' + !!flower + !!frost; return m;
}
function bladeGeometry() {
  const r = mulberry32(8), pos = [], nor = [], t = [], idx = [];
  for (let b = 0; b < 6; b++) {
    const a = r() * 6.28, ox = (r() - .5) * .5, oz = (r() - .5) * .5, h = .65 + r() * .45, w = .021 + r() * .013, lean = .15 + r() * .35, cx = Math.cos(a), sx = Math.sin(a), o = pos.length / 3;
    for (const [k, ww] of [[0, 1], [.5, .8], [1, 0]]) for (const sd of ww ? [-1, 1] : [0]) {
      pos.push(ox + cx * w * ww * sd - sx * lean * k * k, h * k, oz + sx * w * ww * sd + cx * lean * k * k); nor.push(-sx * .7 + cx * sd * .5, 0, cx * .7 + sx * sd * .5); t.push(k);
    }
    idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4);
  }
  return [pos, nor, t, idx];
}
function flowerGeometry() {
  const pos = [], nor = [], t = [], idx = [], N = 7;
  pos.push(-.012, 0, 0, .012, 0, 0, 0, .95, 0); nor.push(0, 0, 1, 0, 0, 1, 0, 0, 1); t.push(0, 0, 1); idx.push(0, 1, 2);
  for (const [tilt, y] of [[.35, .95], [-.3, .94]]) { const o = pos.length / 3; pos.push(0, y + .02, 0); nor.push(0, 1, 0); t.push(2); for (let i = 0; i < N; i++) { const a = i / N * 6.283; pos.push(Math.cos(a) * .095, y + Math.cos(a) * .095 * tilt, Math.sin(a) * .095); nor.push(0, 1, 0); t.push(2); idx.push(o, o + 1 + i, o + 1 + (i + 1) % N); } }
  return [pos, nor, t, idx];
}
/** chunks: [{grass: Float32Array [x,y,z,rot,scale,rand,rand2]*, flowers, cx, cy, cz, r}] */
export class GrassField {
  constructor(scene, chunks, frost = false) {
    this.meshes = [];
    for (const [key, geo, mat] of [['grass', bladeGeometry(), grassMaterial(false, frost)], ['flowers', flowerGeometry(), grassMaterial(true)]]) {
      const [pos, nor, t, idx] = geo, P = new THREE.Float32BufferAttribute(pos, 3), N = new THREE.Float32BufferAttribute(nor, 3), T = new THREE.Float32BufferAttribute(t, 1);
      for (const c of chunks) {
        const a = c[key]; if (!a.length) continue;
        const g = new THREE.InstancedBufferGeometry(), ib = new THREE.InstancedInterleavedBuffer(a, 7);
        g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('aT', T); g.setIndex(idx);
        g.setAttribute('iPos', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iAux', new THREE.InterleavedBufferAttribute(ib, 3, 4));
        g.boundingSphere = new THREE.Sphere(V(c.cx, c.cy, c.cz), c.r);
        const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData = { c, all: a, ib }; m.geometry.instanceCount = 0; scene.add(m); this.meshes.push(m);
      }
    }
  }
  /** Keeps a share of the tufts (they are stored in random order), sorted so the ones that reach furthest come first. */
  setDensity(k) {
    if (this.density === k) return; this.density = k;
    for (const m of this.meshes) {
      const { all, ib } = m.userData, n = Math.ceil(all.length / 7 * k), order = Array.from({ length: n }, (_, i) => i).sort((a, b) => all[a * 7 + 5] - all[b * 7 + 5]), out = new Float32Array(all.length), rand = m.userData.rand = new Float32Array(n);
      order.forEach((o, i) => { out.set(all.subarray(o * 7, o * 7 + 7), i * 7); rand[i] = all[o * 7 + 5]; }); ib.array = out; ib.needsUpdate = true;
    }
  }
  update(cam, q) {
    for (const m of this.meshes) {
      const c = m.userData.c, d = Math.hypot(c.cx - cam.x, c.cz - cam.z);
      // draw every tuft that could be visible from here, and no others: nothing appears or vanishes abruptly
      const limit = (1 - (d - c.r) / q.grassFar) / .6, rand = m.userData.rand; let lo = 0, hi = rand.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (rand[mid] < limit) lo = mid + 1; else hi = mid; }
      m.visible = lo > 0; m.geometry.instanceCount = lo;
    }
  }
}

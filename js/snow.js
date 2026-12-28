// What winter does to a park: the snow on the ground and on everything that stands about, snowmen, and the New Year's tree by the finish.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, lerp } from './sim.js';
import { tex, canvasTex } from './assets.js';
import { U, NOISE } from './render.js';
import { materials, mesh } from './kart.js';
import { snowScarf } from './winter.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Snow: rough and white, blue where the sun doesn't reach, with crystals that flash as you pass. */
const GLINT = `vec3 glint(vec2 w, vec3 toEye, float far){ vec2 q = w * 46., i = floor(q), f = fract(q) - .5; float r = h21(i), a = h21(i + 17.) * 6.283, t = h21(i + 31.) * .9; vec3 n = normalize(vec3(cos(a) * t, 1., sin(a) * t)), h = normalize(uSunDir + toEye); float s = pow(max(0., dot(n, h)), 260.) * step(.55, r) * smoothstep(.32, .1, length(f + (vec2(r, fract(r * 7.)) - .5) * .4)); return vec3(1., .93, .84) * s * 9. * smoothstep(16., 3., far); }`;

export function snowGround(kind) {
  const path = kind === 'path', m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { dtn: { value: tex.forrest_ground_03.nor }, dt: { value: tex.forrest_ground_03.diff } });
    s.vertexShader = 'attribute vec3 aSD; varying vec3 vSD; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSD = aSD; vW = position;');
    const frag = path ? `
      vec2 w = vW.xz; float ad = abs(vSD.y), big = fbm(w * .21), sml = vn(w * 3.1);
      vec3 c = mix(vec3(.76, .80, .87), vec3(.86, .885, .93), fbm(w * 1.3));
      // grooves of all the sleds before you, close together on the racing line
      float g = 0., dg = 0., ice = 0.; for (int i = 0; i < 9; i++) { float k = float(i), at = (k - 4.) * .62 + sin(vSD.x * (.05 + k * .011) + k * 2.1) * .55 + sin(vSD.x * .021 + k) * .7; for (int j = 0; j < 2; j++) { float x = (vSD.y - at - (j == 0 ? .185 : -.185)) / .03, e = exp(-x * x) * (.45 + .55 * smoothstep(.3, .6, vn(vec2(vSD.x * .13, k * 9.)))); g += e; dg += -2. * x * e; } }
      gN = vec3(0., 0., 1.); vec2 e1 = vec2(vn(w * 9. + vec2(.12, 0.)) - vn(w * 9.), vn(w * 9. + vec2(0., .12)) - vn(w * 9.)), e2 = vec2(vn(w * 2.2 + vec2(.1, 0.)) - vn(w * 2.2), vn(w * 2.2 + vec2(0., .1)) - vn(w * 2.2)); gN.xy = -(e1 * 1.5 + e2 * 2.2);
      gN.xy += (texture2D(dtn, w / 1.4).xy * 2. - 1.) * .22; gR = .78; gN.xy += side_ * dg * .13; c *= 1. - .17 * min(1., g); c = mix(c, c * vec3(.86, .93, 1.05), min(1., g) * .5);
      // polished ice in the dips
      ice = smoothstep(.60, .74, fbm(w * vec2(.19, .19) + 41.) + (sml - .5) * .05) * smoothstep(4., 2.7, ad); c = mix(c, vec3(.50, .63, .78) * (.86 + .2 * fbm(w * 2.6)), ice * .72); gR = mix(gR, .16, ice * .85); gN.xy *= 1. - .8 * ice;
      float edge = smoothstep(3., 4.5, ad + (fbm(w * .9) - .5) * 1.8); c = mix(c, vec3(.89, .915, .96), edge); gR = mix(gR, .95, edge); gN.xy = mix(gN.xy, gN.xy * 1.5 + (vec2(vn(w * 5. + 3.), vn(w * 5. + 30.)) - .5) * .7, edge);
      c = mix(c, c * vec3(.80, .74, .66), smoothstep(.66, .84, fbm(w * 1.7 + 9.)) * .3 * (1. - edge) * (1. - ice)); // a little sand from under it
      c *= mix(vec3(.80, .87, 1.), vec3(1.), vSD.z); diffuseColor.rgb = c;` : `
      vec2 w = vW.xz; float ad = abs(vSD.y); vec3 c = mix(vec3(.85, .885, .945), vec3(.92, .935, .965), fbm(w * .3));
      vec2 q = w * 1.15 + vec2(fbm(w * .4), fbm(w * .4 + 9.)) * 2.; float e = .12; // wind ripples and soft hummocks
      float h0 = fbm(q) + .35 * vn(w * vec2(3.1, 7.3)), hx = fbm(q + vec2(e, 0.)) + .35 * vn((w + vec2(e, 0.)) * vec2(3.1, 7.3)), hy = fbm(q + vec2(0., e)) + .35 * vn((w + vec2(0., e)) * vec2(3.1, 7.3)); gN = vec3(-(hx - h0) * 2.1, -(hy - h0) * 2.1, 1.); gN.xy += (vec2(vn(w * 21.), vn(w * 21. + 50.)) - .5) * .16; gR = .92;
      // tracks of hares and crows here and there
      vec2 tr = vec2(dot(w, vec2(.8, .6)), dot(w, vec2(-.6, .8))); float row = floor(tr.y / 9.), off = tr.y - (row + .5) * 9. - sin(tr.x * .13 + row * 3.) * 1.6, step_ = fract(tr.x / .62) - .5; float paw = smoothstep(.05, .025, length(vec2(step_ * .62, abs(off) - .07))) * step(.6, h21(vec2(row, 5.))) * smoothstep(6., 8., ad); c *= 1. - paw * .28;
      c *= mix(vec3(.74, .83, 1.), vec3(1.), vSD.z); diffuseColor.rgb = c;`;
    s.fragmentShader = `varying vec3 vSD; varying vec3 vW; vec3 gN; float gR; uniform sampler2D dt, dtn; uniform vec3 uEye; ${NOISE}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `vec2 side_ = normalize(vec2(dFdx(vSD.y) * dFdy(vW.z) - dFdy(vSD.y) * dFdx(vW.z), dFdy(vSD.y) * dFdx(vW.x) - dFdx(vSD.y) * dFdy(vW.x)) * sign(dFdx(vW.x) * dFdy(vW.z) - dFdy(vW.x) * dFdx(vW.z)) + 1e-9);\n` + frag)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', `{ vec3 N = inverseTransformDirection(normal, viewMatrix); float nf = 1. / (1. + length(vViewPosition) * .03); normal = normalize((viewMatrix * vec4(normalize(N + vec3(1., 0., 0.) * gN.x * nf + vec3(0., 0., 1.) * gN.y * nf), 0.)).xyz); }`)
      .replace('void main() {', GLINT + '\nvoid main() {')
      .replace('#include <opaque_fragment>', `{ vec3 lit = reflectedLight.directDiffuse; float sunny = smoothstep(.12, .6, lit.g); vec3 te = uEye - vW; outgoingLight += glint(vW.xz, normalize(te), length(te)) * sunny; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'snow' + kind; return m;
}

let white; export const snowMaterial = () => white ||= (() => { const m = new THREE.MeshStandardMaterial({ color: '#eef3fa', roughness: .95 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vSP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSP = position;'); s.fragmentShader = 'varying vec3 vSP;\n' + NOISE + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= .93 + .1 * fbm(vSP.xz * 9. + vSP.y * 7.);').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (vec3(vn(vSP.xy * 34.), vn(vSP.yz * 34.), vn(vSP.zx * 34.)) - .5) * .22);'); }; m.customProgramCacheKey = () => 'lumpsnow'; return m; })();
/** A pillow of snow w by d and h high, sagging over its edges. */
export function pillow(w, h, d, seed = 1) {
  const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position, e = (x, k) => Math.sign(x) * Math.abs(x) ** k;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + .16 * (Math.sin(x * 5 + seed) * Math.cos(z * 4 + seed * 2)); p.setXYZ(i, e(x, .5) * w / 2, (y > 0 ? y ** .8 * h * q : y * h * .28), e(z, .5) * d / 2); } g.computeVertexNormals(); return g;
}
/** Snowmen: g at each place {x, y, z, ry, k}. */
export function snowman(scene, at, k = 0) {
  const g = new THREE.Group(), m = snowMaterial(), M = materials(); g.position.set(at.x, at.y, at.z); g.rotation.y = at.ry; scene.add(g);
  const ball = (r, y, s) => { const q = new THREE.SphereGeometry(r, 32, 22), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), f = 1 + .035 * Math.sin(v.x * 17 + s) * Math.sin(v.y * 15 + s * 3) + .02 * Math.sin(v.z * 31 + s); p.setXYZ(i, v.x * f, v.y * f * .94, v.z * f); } q.computeVertexNormals(); return mesh(q, m, 0, y, 0, g); };
  ball(.4, .32, 1 + k); ball(.29, .86, 4 + k); ball(.2, 1.26, 9 + k); const coal = new THREE.MeshStandardMaterial({ color: '#15130f', roughness: .7 }), dot = (x, y, z, r) => mesh(new THREE.IcosahedronGeometry(r, 1), coal, x, y, z, g);
  dot(-.07, 1.32, .175, .02); dot(.07, 1.32, .175, .02); for (let i = 0; i < 5; i++) { const a = (i - 2) * .32; dot(Math.sin(a) * .1, 1.2 - Math.cos(a) * .035 + .02, .178, .011); } for (const y of [.76, .88, 1.0]) dot(0, y, .275 - Math.abs(y - .88) * .22, .02);
  mesh(new THREE.ConeGeometry(.026, .2, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e2701c', roughness: .7 }), 0, 1.265, .28, g);
  const tin = new THREE.MeshStandardMaterial({ color: ['#8a97a3', '#a33b2e', '#3c6f92'][k % 3], metalness: .55, roughness: .45, side: THREE.DoubleSide }), hat = mesh(new THREE.CylinderGeometry(.105, .15, .22, 24, 1, true), tin, .02, 1.52, -.02, g); hat.rotation.set(-.12, 0, -.13); mesh(new THREE.CircleGeometry(.105, 24).rotateX(-Math.PI / 2), tin, 0, .11, 0, hat); // a bucket
  mesh(pillow(.2, .05, .2), m, 0, .11, 0, hat);
  const hug = new THREE.Group(); hug.rotation.y = .5; g.add(hug); g.updateMatrixWorld(true); // (turned a little, so that the end hangs beside the buttons)
  const bulge = (r, y0, y) => Math.sqrt(Math.max(0, r * r - ((y - y0) / .94) ** 2)) * 1.03, round = (_, y) => Math.max(bulge(.4, .32, y), bulge(.29, .86, y), y > 1.1 ? bulge(.2, 1.26, y) : 0);
  snowScarf({ group: hug, neck: 1.1, round, over: .19, up: .045, a: ['#c8102e', '#1f4fbf', '#2c7a4b'][k % 3], b: '#ece6d8' });
  for (const s of [-1, 1]) { const t = [V(s * .24, .92, 0), V(s * .42, 1.02, .04), V(s * .62, 1.2 + .06 * s, .06)]; mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(t), 10, .011, 7), M.beam, 0, 0, 0, g); for (const [a, b] of [[-.06, .09], [.07, .08], [.1, -.01]]) mesh(new THREE.TubeGeometry(new THREE.LineCurve3(t[2], t[2].clone().add(V(s * (.05 + Math.abs(a) * .3), b, a))), 2, .006, 5), M.beam, 0, 0, 0, g); }
  return g;
}

/** The New Year's tree: a spruce hung with straw stars, glass balls, a string of lights and a red star. It all hangs on the tips of the boughs. tree: from newYearSpruce. */
export function newYearTree(scene, at, high, { parts, dark, radius, foot, hang }) {
  const g = new THREE.Group(); g.position.set(at.x, at.y, at.z); scene.add(g); const r = mulberry32(86);
  for (const o of parts) scene.add(o); hang(dark.material); g.add(dark);
  const on = (u, turns, out) => { const t = 1 - Math.sqrt(1 - u * .985), a = t * turns * 2 * Math.PI, y = lerp(foot + .3, high - .12, t), R = radius(y) * out; return V(Math.sin(a) * R, y, Math.cos(a) * R); }; // u: along the string, evenly
  // lights, warm and coloured, that take turns
  const n = 230, cols = ['#ffb347', '#ff5a3c', '#ffd27a', '#58a6ff', '#6fdc7a'].map(c => new THREE.Color(c)), bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.034, 10, 8), new THREE.MeshBasicMaterial({ fog: false }), n), m4 = new THREE.Matrix4(), wire = [];
  bulbs.material.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'varying float vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = .55 + .45 * sin(uTime * 2.2 + float(gl_InstanceID) * 1.7);'); s.fragmentShader = 'varying float vB;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vB * 6.5;'); }; hang(bulbs.material);
  for (let i = 0; i < n; i++) { const p = on(i / n, 9, 1.02); bulbs.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)); bulbs.setColorAt(i, cols[i % 5]); wire.push(p); } g.add(bulbs); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 700, .007, 4), hang(new THREE.MeshStandardMaterial({ color: '#1d2b20', roughness: .8 })), 0, 0, 0, g).castShadow = false;
  // glass balls, and stars plaited of straw
  const glass = ['#c8102e', '#d8a22a', '#1f5fbf', '#b8c4cf'].map(c => hang(new THREE.MeshPhysicalMaterial({ color: c, metalness: .75, roughness: .12, clearcoat: 1, envMapIntensity: 1.6 }))), straw = hang(new THREE.MeshStandardMaterial({ color: '#e3bd62', roughness: .7, side: THREE.DoubleSide }));
  for (let i = 0; i < 64; i++) { const t = (i + r()) / 66, p = on(t, 13.3, 1.0); mesh(new THREE.SphereGeometry(.062 + r() * .035, 18, 14), glass[i % 4], p.x, p.y - .1, p.z, g); }
  const sg = mergeGeometries([0, 1, 2, 3].flatMap(k => [-.02, 0, .02].map(d => new THREE.CylinderGeometry(.006, .006, .36, 5).translate(d, 0, 0).rotateZ(k * Math.PI / 4)))); for (let i = 0; i < 30; i++) { const t = (i + r() * .6) / 32, p = on(t, 7.7, 1.09), o = mesh(sg, straw, p.x, p.y, p.z, g); o.rotation.y = Math.atan2(p.x, p.z); }
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * Math.PI, q = i % 2 ? .13 : .32; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); } s.closePath(); const top = mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .03, bevelSegments: 2 }), hang(new THREE.MeshStandardMaterial({ color: '#d11a2a', emissive: '#ff2a1c', emissiveIntensity: 1.6, roughness: .3 })), 0, high + .2, -.03, g); top.rotation.y = at.ry || 0;
  const glow = new THREE.PointLight('#ffb765', 9, 11, 1.6); glow.position.set(0, high * .3, 0); g.add(glow); g.userData = { bulbs, top }; return g;
}

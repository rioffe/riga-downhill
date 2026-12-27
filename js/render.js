// Renderer, atmosphere shared by every material, sky, and the HDR post chain.
import * as THREE from 'three';
import { tex } from './assets.js';

/** Uniforms shared by reference with every material in the game. */
export const U = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunGlow: { value: new THREE.Color(0, 0, 0) }, uGrassFar: { value: 60 },
  uEye: { value: new THREE.Vector3() }, // the player's camera, also during the shadow pass
  uMorph: { value: new THREE.Vector2(26, 39) }, uMSAA: { value: 1 },
};
export const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p) * .55 + vn(p * 2.13 + 7.) * .3 + vn(p * 4.7 + 3.) * .15; }
`;

// Aerial perspective: exponential haze that glows towards the sun.
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRay;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFogRay = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogRay; uniform vec3 uSunDir; uniform vec3 uSunGlow;\n#endif';
C.fog_fragment = `#ifdef USE_FOG
  float fogD = length(vFogRay);
  float fogF = 1. - exp(-fogDensity * max(0., fogD - 10.));
  float fogS = max(0., dot(vFogRay / max(fogD, 1e-4), uSunDir));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor + uSunGlow * (pow(fogS, 5.) + .25 * fogS), min(fogF, .96));
#endif`;
// Shadows fade out towards the edge of the shadow map instead of being cut off.
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace('return shadow;', 'vec2 se = abs(shadowCoord.xy - .5); return mix(shadow, 1., smoothstep(.44, .5, max(se.x, se.y)));');
// With edges smoothed, a pixel only grazed by a small steep triangle takes its colour from a point beyond the triangle, which can come out far too bright
// and flash white (between bare toes, say). `centroid` keeps that point on the triangle.
for (const k of ['color_pars_vertex', 'color_pars_fragment']) C[k] = C[k].replace(/varying/g, 'centroid varying');
THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, U); };

export const canvas = document.querySelector('#c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.info.autoReset = false;

// ---------------------------------------------------------------- quality
const TIERS = {
  high: { dpr: 1.75, samples: 4, shadow: 4096, grass: 1, grassFar: 62 },
  medium: { dpr: 1.25, samples: 4, shadow: 2048, grass: 0.55, grassFar: 46 },
  low: { dpr: 0.9, samples: 0, shadow: 1024, grass: 0.22, grassFar: 32 },
};
const ORDER = ['high', 'medium', 'low'];
export const quality = {
  pref: 'auto', tier: 'high', get q() { return TIERS[this.tier]; },
  set(pref) {
    this.pref = TIERS[pref] ? pref : 'auto';
    this.tier = this.pref === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 'medium' : 'high') : pref;
    this.apply();
  },
  apply() { this.pending = null; this.acc = this.n = 0; U.uGrassFar.value = this.q.grassFar; U.uMSAA.value = this.q.samples ? 1 : 0; const near = this.tier === 'low' ? 22 : 42; U.uMorph.value.set(near - 16, near - 3); resize(); this.onchange?.(); },
  // In auto mode, step down when the frame rate stays under ~45 fps, but only between races: a change mid-race is visible.
  acc: 0, n: 0, pending: null,
  settle() { if (this.pending) { this.tier = this.pending; this.apply(); } },
  tick(ms) {
    if (this.pref !== 'auto' || ms > 200) return;
    this.acc += ms;
    if (++this.n < 90) return;
    const avg = this.acc / this.n; this.acc = this.n = 0;
    const i = ORDER.indexOf(this.tier);
    if (avg > 22 && i < 2) this.pending = ORDER[avg > 40 ? 2 : i + 1];
  },
};

// ---------------------------------------------------------------- sky
export const SKY_SUN_ANGLE = (0.6003 - 0.5) * Math.PI * 2; // where the sun sits in the photograph
const skyVert = 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const equirect = 'vec2 eq(vec3 d, float rot){ return vec2(atan(d.z, d.x) / 6.2831853 + .5 - rot / 6.2831853, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); }';

export function makeSky(rot, horizon) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { map: { value: tex.sky }, rot: { value: rot }, horizon: { value: horizon }, uSunDir: U.uSunDir, uSunGlow: U.uSunGlow },
    vertexShader: skyVert,
    fragmentShader: `uniform sampler2D map; uniform float rot; uniform vec3 horizon, uSunDir, uSunGlow; varying vec3 vDir; ${equirect}
      void main(){
        vec3 d = normalize(vDir); vec2 uv = eq(d, rot); const float top = 1056. / 2048.;
        uv.y = clamp((uv.y - (1. - top)) / top, .004, .998);
        vec3 e = pow(textureGrad(map, uv, vec2(0.), vec2(0.)).rgb, vec3(2.2)); // no seam at the wrap
        vec3 c = min(e / max(1. - e, .02), vec3(14.));
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = max(vec3(0.), mix(vec3(l), c, 1.55)) * vec3(.93, .97, 1.06);
        c *= .8;
        float s = max(0., dot(d, uSunDir));
        vec3 haze = horizon + uSunGlow * (pow(s, 5.) + .25 * s);
        c = mix(haze, c, smoothstep(-.01, .2, d.y));
        c += vec3(1., .8, .55) * (pow(s, 900.) * 30. + pow(s, 60.) * .9);
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}

/** A clear winter afternoon: pale blue above, apricot towards the sun, thin high cloud. d: direction; s: its cosine to the sun. */
const COLD = `vec3 cold(vec3 d, float s){ float y = max(0., d.y), w = pow(max(0., s), 3.);
  vec3 c = mix(mix(vec3(.60, .66, .80), vec3(1.05, .74, .50), .25 + .75 * w), vec3(.135, .30, .62), 1. - exp(-y * 3.1));
  vec2 p = d.xz / (d.y + .16); float wisp = fbm(p * vec2(1.1, 2.7) + 3.), veil = smoothstep(.44, .82, wisp + .22 * fbm(p * 5.3)) * smoothstep(.02, .3, d.y);
  return mix(c, mix(vec3(.82, .80, .86), vec3(1.5, 1.08, .78), .18 + .82 * w), veil * .72); }`;
const DARK = `vec3 dark(vec3 d){ float y = max(0., d.y); vec3 c = mix(vec3(.050, .070, .125), vec3(.006, .012, .036), 1. - exp(-y * 3.4)); vec3 q = d * 210., i = floor(q); float h = h21(i.xy + i.z * 17.3), r = length(fract(q) - .5); return c + vec3(.8, .88, 1.) * step(.9965, h) * smoothstep(.34, .0, r) * (.5 + 2.2 * fract(h * 7919.)) * smoothstep(.02, .3, d.y); }`;
/** night: stars and no sun, for New Year's Eve. */
export function makeWinterSky(horizon, night = false) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { horizon: { value: horizon }, uSunDir: U.uSunDir, uSunGlow: U.uSunGlow }, vertexShader: skyVert,
    fragmentShader: `uniform vec3 horizon, uSunDir, uSunGlow; varying vec3 vDir; ${NOISE} ${COLD} ${DARK}
      void main(){ vec3 d = normalize(vDir); ${night ? 'gl_FragColor = vec4(mix(horizon, dark(d), smoothstep(-.01, .22, d.y)), 1.); return;' : ''} float s = dot(d, uSunDir), q = max(0., s); vec3 haze = horizon + uSunGlow * (pow(q, 5.) + .25 * q), c = mix(haze, cold(d, s), smoothstep(-.01, .16, d.y));
        c += vec3(1., .74, .45) * (pow(q, 1400.) * 34. + pow(q, 90.) * .7 + pow(q, 12.) * .16); float halo = acos(min(1., q)); c += vec3(1., .86, .7) * .10 * exp(-pow((halo - .384) / .018, 2.)) * smoothstep(0., .1, d.y); // the ring round a winter sun
        gl_FragColor = vec4(c, 1.); }`,
  })); m.renderOrder = -10; m.frustumCulled = false; return m;
}
/** Light from that sky, and from the snow below it. */
export function winterEnvironment(sun, gain, night = false) {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { sun: { value: sun }, gain: { value: gain } }, vertexShader: skyVert,
    fragmentShader: `uniform vec3 sun; uniform float gain; varying vec3 vDir; ${NOISE} ${COLD} void main(){ vec3 d = normalize(vDir); float s = dot(d, sun); vec3 c = cold(d, s), g = mix(vec3(.40, .47, .62), vec3(.72, .58, .48), .3 + .3 * s); gl_FragColor = vec4(mix(g, c, smoothstep(-.04, .04, d.y)) * gain, 1.); ${night ? 'gl_FragColor.rgb = mix(vec3(.10, .13, .22), vec3(.045, .07, .16), smoothstep(-.2, .5, d.y)) * gain;' : ''} }` })));
  return envFrom(s);
}

/** Image-based lighting from the HDR sky, rotated so its sun matches the scene's. */
export function skyEnvironment(rot, gain) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { map: { value: tex.env }, rot: { value: rot }, gain: { value: gain } }, vertexShader: skyVert,
    fragmentShader: `uniform sampler2D map; uniform float rot, gain; varying vec3 vDir; ${equirect} void main(){ gl_FragColor = vec4(texture2D(map, eq(normalize(vDir), rot)).rgb * gain, 1.); }`,
  })));
  return envFrom(s);
}
export function envFrom(scene) { const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(scene, 0.02).texture; p.dispose(); return t; }

// ---------------------------------------------------------------- post: bloom, sun shafts, speed blur, film grade
const fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const fsCam = new THREE.Camera(), fsMesh = new THREE.Mesh(fsGeo), fsScene = new THREE.Scene();
fsMesh.frustumCulled = false; fsScene.add(fsMesh);
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'varying vec2 vUv;\n' + fragmentShader,
});
function draw(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }

const RT = { main: null, down: [], up: [], rays: null };
const px = () => ({ value: new THREE.Vector2() });
const downMat = pass({ t: { value: null }, px: px(), first: { value: 0 } }, `uniform sampler2D t; uniform vec2 px; uniform float first;
  vec3 s(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(40.)); if (first > .5) { c /= 1. + max(c.r, max(c.g, c.b)); } return c; }
  void main(){ vec3 c = s(vec2(0)) * .25 + (s(vec2(-1,-1)) + s(vec2(1,-1)) + s(vec2(-1,1)) + s(vec2(1,1))) * .125 + (s(vec2(-2,0)) + s(vec2(2,0)) + s(vec2(0,-2)) + s(vec2(0,2))) * .0625;
    if (first > .5) c /= max(1e-3, 1. - max(c.r, max(c.g, c.b)));
    gl_FragColor = vec4(c, 1.); }`);
const upMat = pass({ t: { value: null }, b: { value: null }, px: px() }, `uniform sampler2D t, b; uniform vec2 px;
  void main(){ vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(t, vUv + vec2(x, y) * px).rgb * float((2 - abs(x)) * (2 - abs(y))) / 16.;
    gl_FragColor = vec4(mix(texture2D(b, vUv).rgb, c, .62), 1.); }`);
const rayMat = pass({ t: { value: null }, sun: { value: new THREE.Vector2() }, amt: { value: 0 } }, `uniform sampler2D t; uniform vec2 sun; uniform float amt; ${NOISE}
  void main(){ vec2 d = (sun - vUv) * .85 / 28.; vec2 p = vUv + d * h21(gl_FragCoord.xy); vec3 c = vec3(0.); float w = 1.;
    for (int i = 0; i < 28; i++) { vec2 q = clamp(p, .002, .998); vec3 s = texture2D(t, q).rgb; float l = max(s.r, max(s.g, s.b)); c += min(s * smoothstep(.75, 1.6, l), vec3(3.)) * w; w *= .955; p += d; }
    float r = length((sun - vUv) * vec2(1.6, 1.)); gl_FragColor = vec4(c / 28. * amt * exp(-r * 1.3), 1.); }`);
const finalMat = pass({ t: { value: null }, bloom: { value: null }, rays: { value: null }, blur: { value: 0 }, exposure: { value: 1 }, time: { value: 0 }, bloomAmt: { value: 0.12 }, cool: { value: 0 }, aspect: { value: 1 }, center: { value: new THREE.Vector2(0.5, 0.5) } },
  `uniform sampler2D t, bloom, rays; uniform float blur, exposure, time, bloomAmt, aspect, cool; uniform vec2 center; ${NOISE}
  vec3 aces(vec3 c){ // Stephen Hill's fit
    c = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * c;
    c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
    return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * c, 0., 1.); }
  void main(){
    vec2 v = vUv - center; float edge = smoothstep(.22, .85, length(v * vec2(min(aspect, 1.6), 1.)));
    vec3 c = texture2D(t, vUv).rgb;
    if (blur * edge > .002) { float j = h21(gl_FragCoord.xy); for (int i = 1; i < 8; i++) c += texture2D(t, vUv - v * blur * edge * (float(i) - j) / 7.).rgb; c /= 8.; }
    c = mix(c, texture2D(bloom, vUv).rgb, bloomAmt) + texture2D(rays, vUv).rgb;
    c = aces(c * exposure);
    float l = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(l), c, 1.1);                                              // a little more colour
    c += vec3(.012, .008, .016) * (1. - l) + mix(vec3(.018, .006, -.02), vec3(.006, .004, .004), cool) * l;   // cool shadows, warm highlights, like old Kodak/ORWO slides
    c = pow(max(c, 0.), vec3(1. / 2.2));
    vec2 w = vUv - .5; c *= 1. - dot(w, w) * .55;
    c += (h21(gl_FragCoord.xy + fract(time) * 91.) - .5) * .022;
    gl_FragColor = vec4(c, 1.);
  }`);

export function resize() {
  const w = innerWidth, h = innerHeight, q = quality.q;
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.dpr)); renderer.setSize(w, h, false);
  const W = Math.max(8, renderer.domElement.width), H = Math.max(8, renderer.domElement.height);
  for (const r of [RT.main, RT.rays, ...RT.down, ...RT.up]) r?.dispose();
  const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  RT.main = mk(W, H, { depthBuffer: true, samples: q.samples });
  RT.down = []; RT.up = [];
  for (let i = 1; i <= 6; i++) RT.down.push(mk(W >> i, H >> i));
  for (let i = 1; i <= 5; i++) RT.up.push(mk(W >> i, H >> i));
  RT.rays = mk(W >> 2, H >> 2);
}

const _s = new THREE.Vector3(), _f = new THREE.Vector3();
export function renderFrame(scene, camera, o = {}) {
  renderer.info.reset();
  renderer.setRenderTarget(RT.main); renderer.render(scene, camera);
  let src = RT.main;
  for (let i = 0; i < RT.down.length; i++) {
    downMat.uniforms.t.value = src.texture; downMat.uniforms.px.value.set(1 / src.width, 1 / src.height); downMat.uniforms.first.value = i ? 0 : 1;
    draw(downMat, RT.down[i]); src = RT.down[i];
  }
  for (let i = RT.up.length - 1; i >= 0; i--) {
    upMat.uniforms.t.value = src.texture; upMat.uniforms.b.value = RT.down[i].texture; upMat.uniforms.px.value.set(1 / src.width, 1 / src.height);
    draw(upMat, RT.up[i]); src = RT.up[i];
  }
  let amt = 0;
  if (o.rays) {
    camera.getWorldDirection(_f); const facing = _f.dot(U.uSunDir.value);
    _s.copy(U.uSunDir.value).multiplyScalar(1000).add(camera.position).project(camera);
    amt = o.rays * THREE.MathUtils.smoothstep(facing, 0.15, 0.6); rayMat.uniforms.sun.value.set(_s.x * 0.5 + 0.5, _s.y * 0.5 + 0.5);
  }
  rayMat.uniforms.t.value = RT.down[1].texture; rayMat.uniforms.amt.value = amt; draw(rayMat, RT.rays);
  const u = finalMat.uniforms;
  u.t.value = RT.main.texture; u.bloom.value = RT.up[0].texture; u.rays.value = RT.rays.texture;
  u.blur.value = o.blur || 0; u.exposure.value = o.exposure || 1; u.time.value = U.uTime.value % 100; u.bloomAmt.value = o.bloom ?? 0.12; u.cool.value = o.cool || 0; u.aspect.value = innerWidth / innerHeight;
  draw(finalMat, null);
}

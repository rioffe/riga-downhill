// The winter film, shot by shot, as in ../WINTER.md: four girls, four sleds, and New Year's Eve. Built like shots.js.
import { THREE, U, V, clamp, lerp, ease, ramp, mulberry32, vnoise, FRIENDS, hill, kart, drive, on, lookAt, kid, stride, shoot, fx, trails, pushOff, leap, LEAP, FEEL, between } from './stage.js';
import { add, undo, start } from './run.js';
import { drawWinterCards } from './cards-winter.js';

const COLD = { winter: true, sled: true, girl: true, shoes: 'keds', scarf: 'yes', stripe: 'center', wb: 'medium', br: 'medium', bl: 'light' };
const you = { ...COLD, who: 'girl', driver: true, seed: 3, a: '#c8102e', b: '#ffffff', num: 7, top: 'puffer', knit: 'star', hat: 'knit', cut: 'plaits', hair: '#6b4423', ribbon: 'bows', boots: 'felt' };
const ilze = { ...COLD, driver: 'ilze', seed: 8, a: '#ffd400', b: '#1f4fbf', stripe: 'chevron', num: 11, top: 'coat', knit: 'star', hat: 'knit', hair: '#d9b36c', ribbon: 'bows', boots: 'felt', wb: 'short' };
const inga = { ...COLD, driver: 'inga', seed: 9, a: '#ff7a1a', b: '#1d2b4f', stripe: 'split', num: 5, top: 'ski', hat: 'ushanka', hair: '#a5441c', ribbon: 'bows', boots: 'moon' };
const liga = { ...COLD, driver: 'liga', seed: 41, a: '#1f7a5a', b: '#f0e6cf', stripe: 'twin', num: 14, top: 'nordic', knit: 'star', hat: 'knit', hair: '#7a4a2a', boots: 'felt' };
const GIRLS = [ilze, inga, liga, you];
const PUSH = FRIENDS.map((f, i) => ({ ...f, winter: true, scarf: 'yes', shoes: 'keds', top: ['sheep', 'ski', 'puffer', 'nordic'][i], hat: ['ushanka', 'knit', 'knit', 'knit'][i], knit: 'zigzag', boots: ['felt', 'moon', 'felt', 'moon'][i] }));

const DAY = { elev: 27, power: 5.4, colour: '#ffd2a0' }, NIGHT = { night: true, elev: 42, sun: 2.5, colour: '#a9c0ff', power: .75, haze: [.045, .06, .11], glow: [.01, .015, .03], fog: .0042 };
const ark = () => hill('arkadijas', DAY, true), meza = () => hill('meza', DAY, true), bast = () => hill('bastejkalns', DAY, true), eve = () => hill('arkadijas', NIGHT, true);
const RACE = { exposure: 1.42, bloom: .13, rays: .5, cool: 1 }, EVE = { exposure: 1.9, bloom: .3, rays: 0, cool: 1 };
/** One feeling after another: calm, then from a to b seconds into the shot the next one, and so on. */
const feels = (first, ...then) => t => then.reduce((m, [a, b, next]) => between(m, next, ramp(t, a, b)), first), { calm, grin, sly, joy, shout, keen, effort, cross, awe, start: startled } = FEEL;
const steady = (s0, v, d = 0) => t => ({ s: s0 + v * t, d: typeof d === 'function' ? d(t) : d }), sway = (d, k, w = .2) => t => d + (vnoise(t * .55 + k * 7, k) - .5) * 2 * w;
const bone = (g, name) => { let b; g.traverse(o => { if (o.isBone && o.name === name) b = o; }); return b && b.getWorldPosition(V()); }, headOf = k => bone(k.m.kid.group, 'Head').add(V(0, .06, 0));
const cast = (H, ...list) => { add(H.W.scene, ...list, fx.points, trails.mesh); return H.W.scene; };

const GRID = [[inga, 2.55, 2], [ilze, .85, 0], [liga, -.85, 3], [you, -2.55, 1]];
function grid(H, s) { return GRID.map(([look, d, i]) => { const k = kart(look), f = kid(PUSH[i]); k.d0 = d; k.friend = f; k.feel = () => keen; f.feel = () => effort; k.ride = () => ({ s, d }); add(H.W.scene, k, f); return k; }); }

/** One girl, one bar, on her sled by the start, looking at us. */
const portrait = (id, a, look, act, turn, feel, blinks) => ({ id, a, b: a + 1.6, set() {
  const H = ark(), k = kart(look), S = cast(H, k); k.ride = () => ({ s: 30, d: 1.6, yaw: 0 }); Object.assign(k, { feel, blinks, act: (P, t) => { act(P, t); P.headPitch -= .16; } }); // (chin up, or the scarf hides the smile)
  return (t, dt) => { drive(H, k, t, dt); fx.update(dt); const c = on(k, Math.sin(turn) * (2.45 - t * .1), 1.0, Math.cos(turn) * (2.45 - t * .1)); const u = ease((t - .1) / 1.1), side = lerp(-.32, -.19, u); /* closer, to see what she thinks of it */ shoot(c, on(k, side * Math.cos(turn), lerp(.72, look === liga ? .93 : .86, u), -side * Math.sin(turn)), lerp(28, look === liga ? 19.5 : 17.5, u), { shake: .25, t, tall: { to: on(k, 0, lerp(.6, .78, u), 0), fov: lerp(46, 32, u) } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
} });

// ---------------------------------------------------------------- fireworks: every burst is one shader, told only when it went off
const burst = (() => {
  const vs = `attribute vec3 aDir; attribute vec2 aK; uniform float t, size, h; varying float a, k; void main(){ float q = max(0., t - aK.x * .11), r = 1. - exp(-q * 2.3); vec3 p = aDir * size * r + vec3(0., -2.6 * q * q, 0.); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; k = aK.y;
    a = step(.001, q) * smoothstep(2.6, .7, q) * (1. - aK.x * .85) * (q > 1. ? .55 + .45 * sin(q * 60. * (.6 + k) + k * 40.) : 1.); gl_PointSize = clamp((1.05 - aK.x * .6) * h * projectionMatrix[1][1] * .5 / -m.z, 1.5, 40.); }`;
  const fs = 'uniform vec3 c1, c2; uniform float t; varying float a, k; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; gl_FragColor = vec4(mix(mix(vec3(1.6, 1.5, 1.2), c1, smoothstep(0., .35, t)), c2, step(.5, k) * smoothstep(.5, 1.1, t)) * exp(-r * 3.) * a * 15., 0.); }';
  let geo; return (at, size, c1, c2) => {
    geo ||= (() => { const n = 210, m = 8, r = mulberry32(12), d = [], q = []; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, w = Math.sqrt(1 - y * y), e = i * 2.39996, l = .9 + r() * .2, k = r(); for (let j = 0; j < m; j++) { d.push(Math.cos(e) * w * l, y * l, Math.sin(e) * w * l); q.push(j / m, k); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d, 3)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(d, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(q, 2)); return g; })();
    const o = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { t: { value: -1 }, size: { value: size }, h: { value: 1080 }, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) } }, vertexShader: vs, fragmentShader: fs }));
    o.position.copy(at); o.frustumCulled = false; o.renderOrder = 7; o.onBeforeRender = r => { o.material.uniforms.h.value = r.domElement.height; }; return o;
  };
})();
const HUES = [['#ff4a3a', '#ffd27a'], ['#ffc14a', '#ffffff'], ['#4aa0ff', '#d7f0ff'], ['#5fe08a', '#ffe08a'], ['#ff6ad0', '#ffd27a'], ['#ff4a3a', '#ffffff']];
/** The sky over the Old Town. list: [when in the film, to the side, height, size, colours]; their light falls on the snow too. */
function show(H, S, s, list) {
  const m = H.mid(s), y = H.at(s).y, all = list.map(([at, x, h, size, c]) => { const o = burst(V(m.x + m.tx * 130 + m.tz * x, y + h - 9, m.z + m.tz * 130 - m.tx * x), size, ...HUES[c]); o.at = at; o.c = new THREE.Color(HUES[c][0]); add(S, o); return o; });
  const l = new THREE.DirectionalLight('#fff', 0), aim = H.at(s, 0, 0); l.position.copy(aim).add(V(m.tx * 60, 55, m.tz * 60)); l.target.position.copy(aim); add(S, l, l.target);
  return T => { let k = 0; l.color.setRGB(0, 0, 0); for (const o of all) { const t = T - o.at; o.visible = t > 0 && t < 2.8; o.material.uniforms.t.value = t; if (o.visible) { const w = Math.exp(-t * 1.9); k += w; l.color.add(o.c.clone().lerp(new THREE.Color('#fff'), .55).multiplyScalar(w)); } } l.intensity = .42; if (k > 1.6) l.color.multiplyScalar(1.6 / k); };
}
/** A sparkler in a hand: a wire, a bright head, sparks that fly off it, and its light on the face. */
function sparkler(S, f, side, lit = true) {
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(.0022, .0022, .3, 5).translate(0, .15, 0), new THREE.MeshStandardMaterial({ color: '#55504a', metalness: .6, roughness: .5 })), l = lit ? new THREE.PointLight('#ffc37a', 0, 4, 1.8) : null; add(S, wire, ...(l ? [l] : []));
  return (t, dt, up) => {
    const p = bone(f.m.group, side + 'HandMiddle1'), e = p.clone().addScaledVector(up.clone().normalize(), .27); wire.position.copy(p); wire.quaternion.setFromUnitVectors(V(0, 1, 0), up.clone().normalize()); const R = Math.random;
    if (l) { l.position.copy(e); l.intensity = .5 + vnoise(t * 22, 3) * .35; }
    if (dt > 1e-3) { fx.emit(e.x, e.y, e.z, 0, 0, 0, { life: .05, s0: .16, s1: .12, col: [6, 4.6, 2.6], a: 1, g: 0, drag: 0, spark: 1 }); for (let i = 0; i < 9; i++) { const a = R() * 6.283, y = R() * 2 - 1, w = Math.sqrt(1 - y * y), v = 1 + R() * 1.7; fx.emit(e.x, e.y, e.z, Math.cos(a) * w * v, y * v + .3, Math.sin(a) * w * v, { life: .1 + R() * .24, s0: .017, s1: .006, col: [5, 3.4, 1.5], a: 1, g: 3, drag: 3, spark: 1 }); } }
  };
}
/** Two mittens that hold each other at p; way: from the one to the other. Each stops a little short of the middle. */
const clasp = (p, way) => { const d = way.clone().normalize().multiplyScalar(.032); return [p.clone().sub(d), p.clone().add(d)]; };
/** The four, hand in hand, skipping round the tree: half turned to it, with the right hand to the one in front and the left to the one behind. */
function ring(H, t, girls, R, from, v) {
  const c = H.W.tree.position, at = girls.map((f, i) => { const a = from + (v * t + i * .84) / R, x = c.x + Math.sin(a) * R, z = c.z + Math.cos(a) * R; return { a, x, z, y: H.floor(x, z, H.T.finishS + 9), hop: Math.abs(Math.sin(Math.PI * (t / .4 + .5 * (i % 2)))) * .05 }; });
  const hands = at.slice(1).map((q, i) => { const p = at[i], way = V(q.x - p.x, 0, q.z - p.z), n = way.clone().normalize(); return clasp(V((p.x + q.x) / 2, (p.y + q.y + p.hop + q.hop) / 2 + .94 + .035 * Math.sin(t * 7.85), (p.z + q.z) / 2).addScaledVector(n, .04 * Math.sin(t * 7.85 + i)), way); });
  girls.forEach((f, i) => {
    const { a, x, y, z, hop } = at[i], first = i === girls.length - 1;
    stride(f, t, { x, y: y + hop, z, yaw: a + Math.PI / 2 + .3, v, step: .4, t0: (i % 2) * .4, hop, tilt: .05, look: .3 + .3 * Math.sin(t * 1.9 + i * 2), nod: -.06, twist: .4,
      ...(first ? { handR: f.free?.(t) || V(-.34, .42 + .1 * Math.sin(t * 5), .2) } : { joinR: hands[i][0] }), ...(i ? { joinL: hands[i - 1][1] } : { handL: V(.42, .3 + .1 * Math.sin(t * 5), .1) }) });
  });
}
const DANCE = -1.75; // from which side the tree is seen best, with no birch before it
const fin = H => H.T.finishS;

export const SHOTS = [
  // ------------------------------------------------------------ the morning
  { id: 'w01-snow', a: 0, b: 3.2, set() {
    const H = ark(), S = cast(H); H.cityAt(H.yaw(70) - .1, 12); // one pair of tracks, and nobody
    for (let s = 40; s < 90; s += .25) { const m = H.mid(s), d = .5 * Math.sin(s * .16), p = H.at(s, d), g = (W => { W.position.copy(p); W.rotation.y = m.yaw + .08 * Math.cos(s * .16); W.updateMatrixWorld(true); return W; })(new THREE.Object3D()); trails.lay(TRACK, Object.assign(TRACK, { x: p.x, z: p.z, th: g.rotation.y }) && g, .2, false, (x, z) => H.floor(x, z, s)); }
    return t => { const u = ease(t / 3.4); shoot(H.at(44 + 3.5 * t, .15, .3 + 3.4 * u), H.at(56 + 14 * u, 0, .5 + 3.2 * u), 40, { shake: .2, t }); return { scene: S, focus: H.at(50), post: RACE }; };
  } },
  portrait('w02a-ilze', 3.2, ilze, (P, t) => { P.look = .35 + .3 * Math.max(0, Math.sin((t - .2) * 6)); P.lean = .1 * Math.sin(t * 7.85); }, .5, feels({ ...calm, browIn: .3, wide: .2 }, [.35, .7, joy]), [.12, 1.3]),
  portrait('w02b-inga', 4.8, inga, (P, t) => { P.headPitch += lerp(.2, -.05, ramp(t, .15, .6)); P.look = -.4; P.lean = -.05 * Math.sin(t * 3.9); }, -.5, feels(cross, [.6, 1, sly]), [.5]),
  portrait('w02c-liga', 6.4, liga, (P, t) => { P.look = .4; const q = ramp(t, .2, .5) * (1 - ramp(t, 1.1, 1.4)); P.handR.lerp(V(-.3, .62, .28), q); P.handR.x += .07 * Math.sin(t * 15.7) * q; }, .5, feels(grin, [.2, .45, joy], [1.15, 1.45, grin]), [.95]),
  portrait('w02d-you', 8, you, (P, t) => { const q = ramp(t, .1, .35) * (1 - ramp(t, .6, .85)); P.look = lerp(-.4, 1.1, q); P.headPitch -= .1 * ramp(t, .6, .85); P.twist = .35 * q; P.headPitch += .06 * Math.sin(clamp(t - 1.05, 0, .4) * 15.7); }, -.5, feels(keen, [.1, .35, { browL: .5, browR: .5, smile: .1 }], [.7, .95, joy]), [.62]),
  // ------------------------------------------------------------ three, two, one
  { id: 'w03-top', a: 9.6, b: 10.4, set() {
    const H = ark(), ks = grid(H, 22.6), S = cast(H); H.cityAt(H.yaw(24) + .05);
    return (t, dt) => { for (const k of ks) { drive(H, k, t, dt); pushOff(H, k, k.friend, t, { v: 0 }); } fx.update(dt); shoot(H.at(14.8 + .3 * t, -.2, 2.3), H.at(28, -.1, 1.25), 47, { shake: .15, t, tall: { from: H.at(10.6 + .3 * t, -.1, 3), to: H.at(28, 0, .9), fov: 61 } }); return { scene: S, focus: H.at(22), post: RACE }; };
  } },
  { id: 'w04-mittens', a: 10.4, b: 11.2, set() {
    const H = ark(), ks = grid(H, 22.6), k = ks[3], S = cast(H); k.act = (P, t) => { const q = ramp(t, .1, .3); for (const s of ['L', 'R']) { P['hand' + s].z -= .04 * q; P['hand' + s].y += .015 * q; } };
    return (t, dt) => { for (const q of ks) { drive(H, q, t, dt); pushOff(H, q, q.friend, t, { v: 0 }); } fx.update(dt); shoot(on(k, .42, .98, 1.12 - t * .08), on(k, 0, .60, -.02), 27, { shake: .3, t, tall: { to: on(k, 0, .70, -.02), fov: 58 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: 'w05-eyes', a: 11.2, b: 12, set() {
    const H = ark(), ks = grid(H, 22.6), k = ks[1], S = cast(H); k.puff = 9; k.act = P => { P.look = 0; P.headPitch -= .06; }; k.blinks = [.12]; k.feel = feels(keen, [.38, .62, grin]);
    return (t, dt) => { for (const q of ks) { drive(H, q, t, dt); pushOff(H, q, q.friend, t, { v: 0 }); } fx.update(dt); const e = headOf(k); shoot(e.clone().add(on(k, .2, .02, 1.5).sub(on(k, 0, 0, 0))), e, 17 - 1.5 * t, { shake: .2, t }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: 'w06-push', a: 12, b: 14.4, set() {
    const H = ark(), ks = grid(H, 22.6), S = cast(H), dist = t => t < 0 ? 0 : 1.05 * t * t; ks.forEach((k, i) => { k.ride = t => ({ s: 22.6 + dist(t - i * .02), d: k.d0 }); k.feel = feels(keen, [.2 + i * .1, .6 + i * .1, shout], [1.5, 2, joy]); k.friend.feel = feels(effort, [2, 2.3, joy]); });
    return (t, dt) => { for (const k of ks) { drive(H, k, t, dt); const v = t < 0 ? 0 : 2.1 * t; pushOff(H, k, k.friend, t, { v: Math.max(0, v), step: .3, back: Math.max(0, t - 2) * .8, push: 1 - ramp(t, 1.95, 2.2) }); } fx.update(dt); const s = 22.6 + dist(t); shoot(H.at(s + 3.3 - .3 * t, -4.7, .75), H.at(s - .3, -1.6, .75), 45, { shake: .9, t, tall: { from: H.at(s + 7.9 - .3 * t, -3.4, 1.3), to: H.at(s - .3, -.25, 1.15), fov: 66 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  // ------------------------------------------------------------ downhill
  { id: 'w07-off', a: 14.4, b: 17.6, set() {
    const H = ark(), ks = [[ilze, 40, .9], [you, 38.4, -1], [inga, 37, 2.5], [liga, 35.6, -2.5]].map(([l, s, d], i) => { const k = kart(l); k.ride = steady(s - 6, 7.8, sway(d, i, .15)); k.feel = feels([joy, keen, grin, joy][i], [1.4, 1.9, [grin, joy, joy, shout][i]]); return k; }), S = cast(H, ...ks);
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); shoot(H.at(55.5, .1, .34), H.at(50, .05, .75), 46, { shake: .4 + t * .4, t, roll: .02 * t, tall: { from: H.at(59.5, .1, .5), to: H.at(50, .05, 1.9), fov: 60 } }); return { scene: S, focus: H.at(50), post: RACE }; };
  } },
  { id: 'w08-chase', a: 17.6, b: 20.8, set() {
    const H = ark(), ks = [[you, 150, sway(-.6, 1)], [ilze, 158, sway(1.1, 2)], [liga, 162.5, sway(-1.5, 3)], [inga, 154.5, sway(2, 4)]].map(([l, s, d]) => { const k = kart(l); k.ride = steady(s, 11.5, d); return k; }), S = cast(H, ...ks);
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); const s = 150 + 11.5 * t; shoot(H.at(s - 4.4, -.1, 1.75 - .2 * t), H.at(s + 6, .1, .7), 58, { shake: .6, t }); return { scene: S, focus: H.at(s), post: { ...RACE, blur: .03 } }; };
  } },
  { id: 'w09-heel', a: 20.8, b: 24, set() { // how you steer one: lean, and a heel in the snow
    const H = ark(), k = kart(you), o = kart(inga), S = cast(H, k, o), st = t => Math.sin(Math.PI * clamp((t + .1) / 1.6, 0, 9)) > 0 ? 1 : -1; let q = 0;
    k.ride = t => ({ s: 236 + 11 * t, d: -.3 - .9 * Math.sin(Math.PI * t / 1.6 - .5), steer: q, slide: .02 }); o.ride = steady(229, 11.3, 1.7); k.feel = feels(keen, [.75, 1.05, joy], [1.5, 1.8, keen], [2.45, 2.75, joy]); k.blinks = [1.25]; o.feel = () => keen;
    return (t, dt) => { q = lerp(q, st(t), Math.min(1, dt * 9)); for (const e of [k, o]) drive(H, e, t, dt); fx.update(dt); const u = ease((t - 1.2) / .8); shoot(on(k, lerp(-1.75, 1.75, u), lerp(.5, .5, u) + .5 * Math.sin(u * Math.PI), 2.3), on(k, 0, .42, .1), 46, { shake: .5, t, tall: { fov: 62 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: 'w10-pass', a: 24, b: 27.2, set() { // Ilze goes by, waving
    const H = ark(), k = kart(you), a = kart(ilze), l = kart(liga), S = cast(H, k, a, l); k.ride = steady(300, 11.6, -.75); a.ride = t => ({ s: 297.6 + 12.9 * t, d: .55 }); l.ride = steady(293, 12, -1.6);
    a.act = (P, t) => { const q = ramp(t, .9, 1.2) * (1 - ramp(t, 2.4, 2.7)); lookAt(a, P, on(k, 0, .8, 0), q); P.handR.lerp(V(-.42, .56, .2), q); P.handR.x += .09 * Math.sin(t * 15.7) * q; }; k.act = (P, t) => lookAt(k, P, on(a, 0, .8, 0), ramp(t, .8, 1.1) * (1 - ramp(t, 2.7, 3)));
    a.feel = feels(keen, [.6, .9, joy]); a.blinks = [.5, 2.5]; k.feel = feels(grin, [.95, 1.2, startled], [1.8, 2.15, cross]); k.blinks = [.75, 1.75];
    return (t, dt) => { for (const e of [k, a, l]) drive(H, e, t, dt); fx.update(dt); const s = 300 + 11.6 * t; shoot(H.at(s + 4 - .15 * t, .15, .8), H.at(s, -.12, .62), 42, { shake: .6, t, tall: { from: H.at(s + 5.9 - .15 * t, .1, .95), to: H.at(s + .5, .05, .72), fov: 60 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: 'w11-pines', a: 27.2, b: 30.4, set() {
    const H = meza(), ks = GIRLS.map((l, i) => { const k = kart(l); k.ride = steady(300 - i * 3.1, 13.4, sway([.9, -1.1, 1.3, -.5][i], i, .3)); return k; }), S = cast(H, ...ks);
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); const u = ease(t / 3.1), s = 295 + 13.4 * t; shoot(H.at(s - lerp(17, 7.5, u), lerp(1, 3, u), lerp(12, 2.6, u)), H.at(s + lerp(5, 2, u), 0, .4), 48, { shake: .3, t, tall: { from: H.at(s - lerp(18, 11, u), lerp(1, 1.6, u), lerp(12, 3.4, u)), to: H.at(s + lerp(5, 1, u), 0, .4), fov: 60 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'w12-trunks', a: 30.4, b: 33.6, set() {
    const H = meza(), ks = [ilze, you, inga].map((l, i) => { const k = kart(l); k.ride = steady(420 - i * 2.2, 13.4, sway([.4, -.4, .3][i], i, .2)); k.act = P => { P.headPitch += .04; }; k.feel = () => [joy, keen, grin][i]; return k; }), S = cast(H, ...ks);
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); const s = 418 + 13.4 * t; shoot(H.at(s + 1.2 * Math.sin(t * .6), -7.2, 1.25), H.at(s, 0, .75), 35, { shake: .4, t, tall: { from: H.at(s + 7 + .8 * Math.sin(t * .6), -6.9, 1.35), to: H.at(s, 0, 1.8), fov: 54 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'w13-crowd', a: 33.6, b: 36.8, set() {
    const H = bast(), mid = H.T.pre + H.W.hill.length * .5 + 7, ks = [[you, 0, -.9], [ilze, -1.6, .8], [liga, -5, -1.4], [inga, -6.6, 1.2]].map(([l, e, d], i) => { const k = kart(l); k.ride = steady(mid - 26 + e, 11.8, sway(d, i, .2)); k.feel = () => [joy, joy, keen, grin][i]; return k; }), fans = [0, 1, 2, 3].map(i => { const f = kid(PUSH[i], 'fan'); f.p = H.at(mid + [-2.5, -1.4, 1.3, 2.4][i], [5.5, 5.3, 5.3, 5.6][i]); f.y = H.yaw(mid) - Math.PI / 2 - .5; f.feel = t => between(joy, shout, .5 + .5 * Math.sin(t * 3.93 + i * 2)); return f; }), S = cast(H, ...ks, ...fans);
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fans.forEach((f, i) => { const J = leap((t + 3.2 + i * .53) % 1.6), w = J.swing; stride(f, t, { x: f.p.x, y: H.floor(f.p.x, f.p.z, mid), z: f.p.z, yaw: f.y, jump: J, lean: .4 * J.bend, hips: .3 * J.bend, handL: V(.3, .48 + .16 * w, .12), handR: V(-.3, .48 + .16 * w, .14), nod: -.1 }); }); fx.update(dt);
      shoot(H.at(mid + 6.5, -1.9, .85), H.at(mid - 4 + 2.2 * t, 2.1, .95), 50, { shake: .5, t, tall: { from: H.at(mid + 12, -2.6, 1), to: H.at(mid - 4, 3.9, 3), fov: 70 }, wide: { from: H.at(mid + 7, -2.9, .95) } }); return { scene: S, focus: H.at(mid), post: RACE }; };
  } },
  { id: 'w14-level', a: 36.8, b: 38.4, set() {
    const H = bast(), ks = GIRLS.map((l, i) => { const k = kart(l); k.ride = t => ({ s: 420 + 13.2 * t + .5 * Math.sin(t * 2 + i * 1.7), d: [2.1, .7, -.7, -2.1][i] }); k.act = P => { P.headPitch += .05; P.look = [-.3, .3, -.3, .3][i]; }; k.feel = feels({ ...keen, [i % 2 ? 'left' : 'right']: .5 }, [.7 + i * .12, 1.05 + i * .12, i === 1 ? sly : grin]); return k; }), S = cast(H, ...ks);
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); const s = 420 + 13.2 * t; shoot(H.at(s + 5 - .4 * t, 0, .62), H.at(s, 0, .6), 48, { shake: .8, t, tall: { from: H.at(s + 8.3 - .4 * t, 0, .8), to: H.at(s, 0, 1.9), fov: 68 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'w15-finis', a: 38.4, b: 41.6, set() { // all four at once; and then on into the big snowdrift behind the line
    const H = bast(), e = fin(H), v = 12.5, ks = GIRLS.map((l, i) => { const k = kart(l), at = 1.6 + [.02, -.01, .01, 0][i]; k.ride = t => { const q = t - at; return { s: e - k.L / 2 + (q < 0 ? v * q : v * (1 - Math.exp(-q * 1.5)) / 1.5), d: [2.1, .7, -.7, -2.1][i], brake: q > .1 }; }; k.act = (P, t) => { const q = ramp(t, 1.62, 1.85); P.handL.lerp(V(.36, .66, .1), q); P.handR.lerp(V(-.36, .66, .1), q); P.headPitch -= .15 * q; }; k.feel = feels(keen, [1.5 + i * .04, 1.75 + i * .04, shout], [2.7, 3.1, joy]); return k; }), S = cast(H, ...ks);
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); shoot(H.at(e + 11.6 - .3 * t, .5, .8), H.at(e - 1 + 2.6 * ramp(t, 1.5, 3), 0, 1.7 - .95 * ramp(t, 1.1, 2.2)), 42, { shake: .35, t, tall: { from: H.at(e + 15 - .3 * t, .3, 1), to: H.at(e, 0, 2.3), fov: 62 + 14 * ramp(t, 1.3, 2.7) }, wide: { to: H.at(e - 1 + 2.6 * ramp(t, 1.5, 3), 0, 2.9 - .9 * ramp(t, 1.1, 2.2)) } }); return { scene: S, focus: H.at(e), post: RACE }; };
  } },
  // ------------------------------------------------------------ the evening
  { id: 'w16-tree', a: 41.6, b: 46.4, set() { // dark. They come out of the wood with the sleds behind them, and there it stands
    const H = eve(), e = fin(H), S = cast(H); H.cityAt(H.yaw(e + 40), 30); const fs = [[you, 0, -1.2], [ilze, .5, -.2], [inga, 1.3, .9], [liga, 1.6, 1.9]].map(([l, back, d], i) => { const f = kid(l); add(S, f); return Object.assign(f, { back, d, i, feel: feels(calm, [.6 + i * .2, 1.4 + i * .2, awe], [3.2, 4, { ...grin, browIn: .3 }]) }); });
    return (t, dt) => { for (const f of fs) { const s = e - 3.4 - f.back + 1.05 * t, p = H.at(s, f.d - .0 * t); stride(f, t, { x: p.x, y: p.y, z: p.z, yaw: H.yaw(s) - .55 * ramp(t, 1, 3), v: 1.05, step: .5, t0: f.i * .23, look: -.45 * ramp(t, .4, 2) + .1 * Math.sin(t + f.i), nod: -.12 * ramp(t, 1, 3) }); } fx.update(dt);
      const u = ease(t / 4.8); shoot(H.at(e - 8.2 + 1.6 * u, 1.6 + .7 * u, 1.5 + .2 * u), H.at(e + 8, -5.2, 2.1 + .5 * u), 44, { shake: .15, t, tall: { from: H.at(e - 10.6 + 1.6 * u, 2.6 + .5 * u, 1.7 + .2 * u), to: H.at(e + 8, -4.2, 2.3 + .4 * u), fov: 62 }, wide: { to: H.at(e + 8, -3.4, 2.1 + .5 * u) } }); return { scene: S, focus: H.at(e), post: EVE }; };
  } },
  { id: 'w17-dance', a: 46.4, b: 49.6, set() {
    const H = eve(), S = cast(H), fs = [liga, inga, ilze, you].map((l, i) => { const f = kid(l); add(S, f); f.feel = t => between(joy, shout, .5 + .5 * Math.sin(t * 2.6 + i * 1.7)); return f; }), c = H.W.tree.position, y0 = H.yaw(fin(H)) + Math.PI - DANCE, z = sparkler(S, fs[3], 'Right');
    return (t, dt) => { ring(H, t, fs, 2.25, y0 - 1.5, 1.55); fx.update(dt); z(t, dt, V(0, 1, 0)); const a = y0 - .05 + .12 * t, from = r => { const p = V(c.x + Math.sin(a) * r, 0, c.z + Math.cos(a) * r); p.y = H.floor(p.x, p.z, fin(H) + 9) + 1.0; return p; }, p = from(6.9), q = -.7 + .62 * t; /* a tall frame goes along with them */ shoot(p, V(c.x, c.y + 1.45, c.z), 47, { shake: .3, t, tall: { from: from(8.7), to: V(c.x + Math.cos(a) * q, c.y + 1.9, c.z - Math.sin(a) * q), fov: 64 } }); return { scene: S, focus: c, post: EVE }; };
  } },
  { id: 'w18-sparks', a: 49.6, b: 51.2, set() { // two faces and two sparklers
    const H = eve(), S = cast(H), e = fin(H) + 4, fs = [[you, -4.6, -.16], [inga, -5.25, .14]].map(([l, d, y]) => { const f = kid(l); add(S, f); return Object.assign(f, { p: H.at(e, d), y: H.yaw(e) + Math.PI + y }); }), z = [sparkler(S, fs[0], 'Left'), sparkler(S, fs[1], 'Right')];
    fs[0].feel = feels({ ...awe, left: .5 }, [.4, .75, joy]); fs[0].blinks = [.3, 1.3]; fs[1].feel = feels({ ...grin, right: .6 }, [.65, 1, { ...joy, right: .25 }]); fs[1].blinks = [.85];
    const by = H.at(e + 3, -6.5); S.children.filter(o => o.isGroup && !fs.some(f => f.m.group === o) && Math.hypot(o.position.x - by.x, o.position.z - by.z) < 4 && bone(o, 'Hips')).forEach(o => { const k = o.scale.x; o.scale.setScalar(1e-4); undo.push(() => o.scale.setScalar(k)); }); // nobody else in the picture
    return (t, dt) => { fs.forEach((f, i) => { const s = i ? -1 : 1; stride(f, t, { x: f.p.x, y: H.floor(f.p.x, f.p.z, e), z: f.p.z, yaw: f.y, tilt: .04 * Math.sin(t * 7.85 + i), [i ? 'handR' : 'handL']: V(s * (.3 + .05 * Math.sin(t * 7.85)), .40 + .05 * Math.cos(t * 7.85), .27), look: s * .2, nod: -.08 }); }); fx.update(dt); z[0](t, dt, V(.1, 1, 0)); z[1](t + 3, dt, V(-.1, 1, 0)); const m = H.at(e - 2.35, -4.92, 1.42); const u = ease(t / 1.5); shoot(m, H.at(e, -4.92, lerp(1.34, 1.42, u)), lerp(32, 23, u), { shake: .25, t, tall: { fov: lerp(47, 40, u) } }); return { scene: S, focus: H.at(e), post: EVE }; };
  } },
  { id: 'w19-midnight', a: 51.2, b: 60, set() { // midnight: from behind the four of them, the sky over the Old Town
    const H = eve(), e = fin(H), S = cast(H), s = e + 8.5; H.cityAt(H.yaw(s) + .02, 60);
    const sky = show(H, S, s, [[51.2, -4, 36, 24, 1], [52, 15, 44, 20, 0], [52.8, -20, 40, 20, 2], [53.4, 4, 48, 26, 4], [54.4, -14, 36, 22, 3], [55.2, 17, 40, 21, 1], [56, 0, 33, 26, 0], [56.8, -20, 42, 20, 4], [57.2, 16, 36, 23, 2], [57.6, -4, 40, 30, 1], [58, 20, 46, 18, 5], [58.4, -16, 34, 20, 0]]);
    const fs = [[ilze, 1.65], [inga, .65], [liga, -.35], [you, -1.35]].map(([l, d], i) => { const f = kid(l); add(S, f); return Object.assign(f, { p: H.at(s, d), i, feel: () => joy }); }), z = [sparkler(S, fs[0], 'Left'), sparkler(S, fs[3], 'Right')];
    return (t, dt) => { const T = 51.2 + t, yaw = H.yaw(s), js = fs.map(f => { const u = t + .4 - f.i * .05, n = Math.floor(u / 1.6); return leap(n >= 0 && n < 4 ? u - n * 1.6 : 0); }), base = fs.map((f, i) => H.floor(f.p.x, f.p.z, s) + .79 + js[i].h);
      const arm = J => .24 + (J.swing > 0 ? .3 : .12) * J.swing, hands = fs.slice(1).map((f, i) => { const p = fs[i].p; return clasp(V((p.x + f.p.x) / 2, (base[i] + base[i + 1] + arm(js[i]) + arm(js[i + 1])) / 2, (p.z + f.p.z) / 2), V(f.p.x - p.x, 0, f.p.z - p.z)); }); // each holds the next one's hand, and they swing them up as they jump
      for (const f of fs) { const J = js[f.i], w = Math.sin(t * 3.93 + f.i), wave = y => y + .05 * w + .12 * J.swing; stride(f, t, { x: f.p.x, y: H.floor(f.p.x, f.p.z, s), z: f.p.z, yaw, jump: J, lean: .42 * J.bend, hips: .3 * J.bend, nod: -.24, look: .25 * Math.sin(t * .8 + f.i * 2), tilt: .03 * w,
        ...(f.i ? { joinL: hands[f.i - 1][1] } : { handL: V(.38, wave(.5), .1) }), ...(f.i < 3 ? { joinR: hands[f.i][0] } : { handR: V(-.38, wave(.5), .1) }) }); }
      fx.update(dt); z[0](t, dt, V(.1, 1, 0)); z[1](t + 5, dt, V(-.1, 1, 0)); sky(T); const u = ease(t / 8); shoot(H.at(s - 6.6 - .7 * u, -.4, 1.0 + .3 * u), H.at(s + 10, -.35, 4.3 + .1 * u), 54, { shake: .15, t, tall: { fov: 74 } }); return { scene: S, focus: H.at(s), post: EVE }; };
  } },
];
var TRACK = { st: { L: 1.1 }, x: 0, z: 0, th: 0 };
await start(SHOTS, drawWinterCards);

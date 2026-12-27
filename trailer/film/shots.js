// The film, shot by shot, as in ../SCRIPT.md. A shot is {id, a, b (seconds in the film), set()}; set() puts the scene
// together and returns frame(t, dt), called for every frame in order, t from the start of the shot. frame() places the
// karts, the kids and the camera and returns what to draw: {scene, focus, post}.
import { THREE, U, V, clamp, lerp, ease, ramp, mix, vnoise, seed, loadGame, LOOKS, FRIENDS, hill, kart, hide, drive, on, lookAt, kid, stride, cam, shoot, garage, fx, renderFrame, boxOf, restRopes, gaps, pushOff } from './stage.js';
import { canvas, resize } from '../../js/render.js';
import { drawCards } from './cards.js';

const D = Math.PI / 180, { you, andris, ilze, juris } = LOOKS;
let props = []; // what this shot has put into a scene, taken out again after it
const add = (scene, ...list) => { for (const o of list) { const q = o.m?.group || o; scene.add(q); props.push([scene, q]); } };
const undo = []; // things to put back after the shot
const RACE = { exposure: 1.3, bloom: .1, rays: .38 }, SHED = { exposure: 1.6, bloom: .14 };
const steady = (s0, v, d = 0, a = 0) => t => ({ s: s0 + v * t + a * t * t / 2, d: typeof d === 'function' ? d(t) : d });
const sway = (d, k, w = .22) => t => d + (vnoise(t * .55 + k * 7, k) - .5) * 2 * w;

// ---------------------------------------------------------------- light
const DAWN = { elev: 25, sun: .42, colour: '#ffc684', power: 6.4, haze: [.60, .56, .52], fog: .0036 }, EVENING = { elev: 17, sun: Math.PI - .5, colour: '#ffb060', power: 7, haze: [.66, .54, .44], fog: .0036 };
const ark = () => hill('arkadijas'), meza = () => hill('meza'), bast = () => hill('bastejkalns');

/** A steel bearing on its own, taken off a kart's axle. */
function looseBearing(r = you.br) { const w = kart({ ...you, br: r }, 'donor').m.wheels[0], g = new THREE.Group(), m = new THREE.Mesh(w.geometry, w.material); m.castShadow = m.receiveShadow = true; g.add(m); g.wheel = m; g.r = { small: .07, medium: .09, large: .115 }[r];
  const A = w.parent.children, n = A.indexOf(w); for (const q of [A[n + 1], A[n + 2]]) for (const sd of q === A[n + 1] ? [0] : [-1, 1]) { const c = new THREE.Mesh(q.geometry, q.material); c.castShadow = true; c.rotation.z = Math.PI / 2; c.position.x = sd * .026; m.add(c); } return g; } // with the dark plate and the bolt it has on the kart
const rollBearing = (H, b, s, d, t, wob = .16) => { const p = H.at(s, d); p.y = H.floor(p.x, p.z, s) + b.r; b.position.copy(p); b.rotation.set(0, H.yaw(s) + Math.sin(t * 3.1) * wob * .5, Math.sin(t * 4.3 + 1) * wob, 'YXZ'); b.wheel.rotation.x = s / b.r; };

// ---------------------------------------------------------------- the four on the start line, right to left as you see them from behind
const GRID = [[juris, 2.55, 2], [andris, .85, 0], [ilze, -.85, 1], [you, -2.55, 3]];
function grid(H, scene, s) { return GRID.map(([look, d, i]) => { const k = kart(look), f = kid(FRIENDS[i]); k.d0 = d; k.friend = f; k.ride = () => ({ s, d }); add(scene, k, f); return k; }); }
const pusher = (H, k, t, o) => pushOff(H, k, k.friend, t, o);

/** A kart standing without its rider: the ropes lie on the deck. */
const empty = k => { const m = k.m; hide(m.kid.group); k.m = { ...m, update(...a) { m.update(...a); restRopes(k); } }; return k; };

// ---------------------------------------------------------------- the touch in Mežaparks: one event, four shots; w is the time in the park
const HIT = 442, SLOW = .1;
const spin = {
  you: w => { const q = Math.max(0, w), s = w < 0 ? HIT + 14.4 * w : HIT + 13.6 * q - 2.6 * q * q; return { s, d: w < 0 ? 1.33 : lerp(1.33, 3.5, ramp(q, 0, .95)) - .5 * ramp(q, .95, 1.8), yaw: 1.28 * ramp(q, 0, .42) * (1 - ramp(q, .66, 1.2)) - .16 * ramp(q, .95, 1.25) * (1 - ramp(q, 1.25, 1.7)), roll: -.24 * ramp(q, 0, .2) * (1 - ramp(q, .5, .68)), up: .07 * ramp(q, 0, .2) * (1 - ramp(q, .5, .68)), slide: q > 0 && q < 1.3 ? .8 : 0, del: q > .02 ? -.38 * ramp(q, .02, .2) + .7 * ramp(q, .6, .8) - .32 * ramp(q, 1, 1.4) : undefined, brake: w > .52 && w < 1.3, quick: w > .5 && w < .7 ? 9 : 1 }; },
  andris: w => ({ s: HIT + .35 + (w < 0 ? 13.35 * w : 12.9 * w), d: .4 - .35 * ramp(w, 0, .5), yaw: -.13 * ramp(w, 0, .12) * (1 - ramp(w, .15, .5)) }),
};
const clockAt = { // shot time -> time in the park
  16: t => t < .1 ? t : .1 + (t < .35 ? (t - .1) - .9 * (t - .1) ** 2 / .5 : .1375 + (t - .35) * SLOW), get w16() { return this[16](1.5); },
  17: t => clockAt.w16 + t * SLOW, 18: t => clockAt.w16 + .15 + t * SLOW, 19: t => clockAt.w16 + .3 + t * SLOW + .9 * (t < 1 ? t ** 3 / 3 : 1 / 3 + (t - 1)),
};
function crash(n) {
  const H = meza(), S = H.W.scene, a = kart(you), b = kart(andris); a.ride = spin.you; b.ride = spin.andris; add(S, a, b, fx.points);
  a.act = (P, w) => { const q = ramp(w, 0, .3); P.look = -.7 * q * (1 - ramp(w, .8, 1.1)); P.lean = (P.lean || 0) + .22 * q * (1 - ramp(w, .6, .9)); P.headPitch = (P.headPitch || 0) + .1 * q; };
  b.act = (P, w) => { if (w < .7) lookAt(b, P, on(a, 0, .8, 0), ramp(w, -.5, 0), 1.7); };
  const bang = w => { if (bang.done || w < 0) return; bang.done = true; const p = on(a, -.44, .08, a.L / 2), f = H.yaw(HIT); for (let i = 0; i < 5; i++) fx.sparks(p.x, p.y, p.z, Math.sin(f) * 13, Math.cos(f) * 13, 14); for (let i = 0; i < 8; i++) fx.dust(p.x, p.y, p.z, Math.sin(f) * 9, Math.cos(f) * 9, [.5, .47, .42]); };
  let w0 = null; const go = t => { // from half a second before the touch up to now, so the sparks are where they should be
    const to = clockAt[n](t); if (w0 === null) { w0 = -.6; } while (w0 < to - 1e-6) { const dw = Math.min(to - w0, 1 / 120); w0 += dw; for (const k of [a, b]) drive(H, k, w0, dw); bang(w0); fx.update(dw); } return to; };
  return { H, S, a, b, go };
}

// ---------------------------------------------------------------- in the shed
const PAINTS = [ // one a beat; [base, trim, stripe, number, then from b11 who's in it: hat, top, knit]
  ['#c8102e', '#ffffff', 'none', 7], ['#ffd400', '#1f4fbf', 'chevron', 11], ['#121212', '#d4a32a', 'twin', 1], ['#ff7a1a', '#121212', 'split', 5],
  ['#0f5132', '#ffffff', 'center', 9], ['#1f4fbf', '#ffd400', 'chevron', 14], ['#b9bec4', '#0c7c7a', 'twin', 3], ['#7a1f1f', '#e9d8a6', 'center', 22],
  ['#ff7a1a', '#1d3b8f', 'split', 5, 'cap', 'tee'], ['#0f5132', '#e9d8a6', 'twin', 9, 'knit', 'knit', 'star'], ['#1b1f4a', '#e63946', 'chevron', 12, 'helmet', 'flannel'], ['#ffd400', '#1f4fbf', 'center', 11, 'none', 'knit', 'stripes'],
  ['#121212', '#d4a32a', 'chevron', 1, 'cap', 'flannel'], ['#1f4fbf', '#ffffff', 'split', 14, 'knit', 'tee'], ['#0c7c7a', '#ece6d8', 'twin', 3, 'cap', 'knit', 'zigzag'], ['#c8102e', '#ffffff', 'center', 7, 'helmet', 'tee'],
];
const fill = (g, x, y, z, k) => { const l = new THREE.PointLight(0xffe0b8, k, 8, 1.6); l.position.set(x, y, z); add(g.scene, l); };
/** One rider, one bar, in the shed, looking at us. */
const portrait = (id, a, look, act, from = [.5, .62, 2.35], fov = 27) => ({ id, a, b: a + 2, set() {
  const g = garage(), k = kart(look); g.enter(); g.turntable.rotation.y = 0; add(g.turntable, k); k.m.group.position.z = -.05; fill(g, 1.3, 1.5, 2.6, 9); k.act = act;
  return (t, dt) => { k.m.update(Math.sin(t * 1.3 + 1) * .05, 0, { dt, t, speed: 0, act: P => k.act?.(P, t, k), hold: k.hold ||= {} }); shoot(V(from[0], from[1] + .12, from[2] - t * .09), V(-.24, .62, .1), fov, { shake: .25, t, tall: { from: V(from[0] * .8, from[1] + .16, from[2] + .25 - t * .09), to: V(-.01, .56, .1), fov: fov * 1.6 } }); return { scene: g.scene, post: SHED }; };
} });

export const SHOTS = [
  // ------------------------------------------------------------ 0. the hill
  { id: '01-path', a: 0, b: 4, set() {
    const H = hill('arkadijas', DAWN), b = looseBearing(); add(H.W.scene, b); H.cityAt(H.yaw(70) - .1, 110);
    const s = t => 43.62 + 1.6 * t + .2 * t * t;
    return t => { rollBearing(H, b, s(t), .1 - .32 * ramp(t, 0, 3) + Math.sin(t * 1.4) * .1, t); const c = 43.9 + 1.15 * t + .12 * t * t; shoot(H.at(c, .34, .1 + .02 * t), H.at(c + 3.2, -.08, .12), 38, { shake: .3, t }); return { scene: H.W.scene, focus: b.position, post: RACE }; };
  } },
  { id: '02-town', a: 4, b: 8, set() {
    const H = hill('arkadijas', DAWN), b = looseBearing(); add(H.W.scene, b); H.cityAt(H.yaw(70) - .1, 110);
    return t => { rollBearing(H, b, 56 + 3.4 * t, -.2 + Math.sin(t) * .15, t); const u = ease(t / 3.7); shoot(H.at(50 + 5 * u, .3 - .3 * u, .5 + 17.5 * u), H.at(60 + 30 * u, 0, .2 + 15.5 * u), 40 + 6 * u, { shake: .15, t }); return { scene: H.W.scene, focus: b.position, post: RACE }; };
  } },
  // ------------------------------------------------------------ I. the shed
  { id: '03-build', a: 8, b: 16, set() {
    const g = garage(), k = empty(kart({ ...you, a: '#cfa364', b: '#a9793f', stripe: 'none' }, 'bare')), G = k.m.group, C = [...G.children]; g.enter(); g.turntable.rotation.y = 0; add(g.turntable, k); add(g.scene, fx.points);
    const rear = [...C[3].children], front = [...C[4].children], sideWheels = A => [2, 3, 4, 6, 7, 8].map(i => A[i]), rest = A => A.filter(o => !sideWheels(A).includes(o)), lash = front.slice(12);
    const beam = kartBlocks(); add(g.turntable, ...beam);
    // [bar 5-8, beat] -> the parts that land then; `from` is where they come from
    const steps = [[.5, [C[0], C[1], C[2], C[8], C[9]], V(0, .5, 0)], [1.5, rest(rear), V(0, 0, -.5)], [2.5, rest(front).filter(o => !lash.includes(o)), V(0, 0, .55)], [3.5, [C[5], C[6], C[7]], V(0, .45, 0)],
      [4.5, sideWheels(rear), V(.4, 0, 0)], [5.5, sideWheels(front), V(.4, 0, 0)], [6.5, [C[14], C[15], C[16], C[10], C[11], C[12]], V(0, .45, 0)], [7.5, [C[13], C[19], C[20], C[21], C[22], ...lash], V(0, .25, .1)]];
    const home = new Map(); for (const [, l] of steps) for (const o of l) home.set(o, o.position.clone()); undo.push(() => { for (const [o, p] of home) { o.position.copy(p); o.visible = true; } });
    let jumped = new Set();
    return (t, dt) => {
      const q = Math.floor(t * 12 + .001) / 12; // twelve pictures a second: stop motion
      const tw = q >= 7.5 ? [.34, .34, -.34, -.34, .2, 0][Math.min(5, ((q - 7.5) * 12) | 0)] : 0;
      for (const [o, p] of home) o.position.copy(p); k.spin = 0;
      k.m.update(tw, 0, { dt: 0, t: q, speed: 0, hold: k.hold });
      for (const [at, list, from] of steps) { const left = at - q, n = Math.round(left * 12); for (const o of list) {
        o.visible = n <= 2; const f = n > 0 ? [0, .3, 1][Math.min(2, n)] : 0, sx = from.x ? Math.sign(home.get(o).x || 1) : 1;
        if (![C[19], C[20], C[21], C[22]].includes(o)) o.position.copy(home.get(o)).add(V(from.x * f * sx, from.y * f, from.z * f)); }
        if (q >= at && !jumped.has(at)) { jumped.add(at); for (let i = 0; i < (at < 1 ? 46 : 9); i++) { const a = Math.random() * 6.28, e = .3 + Math.random() * .4; fx.emit(Math.cos(a) * e * .8, .03, Math.sin(a) * e * 1.3, Math.cos(a) * .7, .2 + Math.random() * .5, Math.sin(a) * .7, { life: .7 + Math.random() * .7, s0: .04, s1: .3, col: [.42, .34, .24], a: .12, g: .1, drag: 2.2, spark: 0 }); } } }
      const w = m => Math.max(0, q - m) * 14 * Math.exp(-Math.max(0, q - m) * .55); for (const i of [2, 6]) { rear[i].rotation.x = w(4.5); front[i].rotation.x = w(5.5); }
      for (const b of beam) b.visible = q < 5.5; C[17].visible = q >= .5; const j = (q * 12 | 0) * 7.3; G.rotation.y = (vnoise(j, 1) - .5) * .012; G.position.set((vnoise(j, 2) - .5) * .004, 0, -.05);
      fx.update(dt); const u = t / 8, a = lerp(.95, .42, ease(u)); shoot(V(Math.sin(a) * lerp(2.75, 2.45, u), lerp(1.25, .95, u), Math.cos(a) * lerp(2.75, 2.45, u)), V(-.02, lerp(.2, .3, ease(u)), .02), 34, { shake: .12, t, tall: { fov: 62 } }); return { scene: g.scene, post: SHED };
    };
  } },
  { id: '04-paint', a: 16, b: 24, set() {
    const g = garage(); g.enter(); g.turntable.rotation.y = -.3; fill(g, 1.5, 1.6, 2.6, 7); let now = -1, k = null; const cans = g.cans, was = cans.map(m => m.color.getHex()); undo.push(() => cans.forEach((m, i) => m.color.setHex(was[i])));
    const all = PAINTS.map((p, i) => { const q = kart({ ...you, a: p[0], b: p[1], stripe: p[2], num: p[3], hat: p[4] || 'none', top: p[5] || 'tee', knit: p[6] || 'star' }, 'paint' + i); if (i < 8) empty(q); add(g.turntable, q); q.m.group.position.set(0, 0, -.05); return q; });
    return (t, dt) => {
      const i = clamp(Math.floor(t * 2 + 1e-6), 0, 15); if (i !== now) { now = i; all.forEach((q, j) => { q.m.group.visible = j === i; }); k = all[i]; const p = PAINTS[i]; cans.forEach((m, j) => m.color.set(p[j % 2])); }
      const beat = t * 2 - i; k.act = P => { P.headPitch += .12 * Math.exp(-beat * 7) * (i > 7 ? 1 : 0); if (i === 15) P.look = .22; else if (i > 7) P.look = [.3, -.25, .1, -.35, .28, -.1, .3][i - 8]; };
      k.m.update(Math.sin(t * .9) * .12, 0, { dt, t, speed: 0, act: P => k.act(P), hold: k.hold }); g.turntable.rotation.y = -.42 + t * .1;
      const u = ease((t - .7) / 3.5), p = path([V(.98, 1.12, -1.78), V(1.0, 1.3, -.95), V(1.25, 1.62, .6), V(1.35, 1.12, 2.2), V(1.3, .92, 2.75)], u), to = path([V(1.13, 1.03, -2.36), V(1.0, .98, -2.3), V(.4, .72, -1.1), V(.02, .5, -.05), V(0, .47, 0)], u);
      shoot(p, to, lerp(26, 34, u), { shake: .2, t, tall: { fov: lerp(64, 48, u) } }); return { scene: g.scene, post: SHED };
    };
  } },
  portrait('05a-andris', 24, andris, (P, t) => { P.headPitch += lerp(.14, -.07, ramp(t, .25, .8)); P.look = .2; P.twist = .05; }),
  portrait('05b-ilze', 26, ilze, (P, t) => { P.look = .2 + .3 * Math.max(0, Math.sin((t - .3) * 5)) * (t < 1.4 ? 1 : 0); P.lean = .1 * Math.sin(t * 5); P.headPitch += -.03; }, [.42, .56, 2.05]),
  portrait('05c-juris', 28, juris, (P, t, k) => { // pushes his glasses up
    const q = ramp(t, .35, .7) * (1 - ramp(t, 1.15, 1.5)); P.look = .2; P.headPitch += .1 * q; k.hold ||= {}; k.hold.R = q > .02 ? P.handR.clone().add(V(0, -.02, .03)) : null; P.handR.lerp(V(.015, .59, .2), q); if (q > .02) P.ropeR.set(-.5, .8, .2); }, [.5, .66, 2.35]),
  portrait('05d-you', 30, you, (P, t) => { const q = ramp(t, .2, .55) * (1 - ramp(t, 1.0, 1.35)); P.look = lerp(.2, -1.2, q); P.twist = -.45 * q; P.headPitch += .02 - .05 * q + .05 * Math.sin(clamp(t - 1.4, 0, .5) * 12.6); }),
  // ------------------------------------------------------------ II. the start
  { id: '06-top', a: 32, b: 34, set() {
    const H = ark(), S = H.W.scene, ks = grid(H, S, 22.6); H.cityAt(H.yaw(24) + .05);
    return (t, dt) => { for (const k of ks) { drive(H, k, t, dt); pusher(H, k, t, { v: 0 }); } shoot(H.at(14.6 + .25 * t, -.2, 2.35 + .06 * t), H.at(28, -.1, 1.35), 47, { shake: .15, t, tall: { from: H.at(12.4 + .25 * t, -.1, 3 + .06 * t), to: H.at(28, 0, .9), fov: 60 } }); return { scene: S, focus: H.at(22, 0), post: RACE }; };
  } },
  { id: '07a-fists', a: 34, b: 35, set() {
    const H = ark(), S = H.W.scene, ks = grid(H, S, 22.6), k = ks[3];
    k.act = (P, t) => { const q = ramp(t, .12, .3); for (const s of ['L', 'R']) { P['hand' + s].z -= .035 * q; P['hand' + s].y += .012 * q; } };
    return (t, dt) => { for (const q of ks) { drive(H, q, t, dt); pusher(H, q, t, { v: 0 }); } shoot(on(k, .1, .74, 1.2 - t * .05), on(k, .0, .44, .05), 31, { shake: .3, t, tall: { to: on(k, 0, .52, .05), fov: 54 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: '07b-bearing', a: 35, b: 36, set() {
    const H = ark(), S = H.W.scene, ks = grid(H, S, 22.6), k = ks[3], f = kid(FRIENDS[1], 'flick'); add(S, f);
    return (t, dt) => {
      for (const q of ks) { drive(H, q, t, dt); pusher(H, q, t, { v: 0 }); } const w = k.m.wheels[2]; w.rotation.x = t < .2 ? 0 : 30 * (1 - Math.exp(-(t - .2) * .9)) / .9;
      const c = on(k, -.9, 0, k.L / 2 - .12), hand = ramp(t, .05, .2), away = ramp(t, .2, .42); stride(f, t, { x: c.x, y: c.y - .7, free: true, z: c.z, yaw: k.yaw + Math.PI / 2, lean: .95, handR: V(-.05 + .1 * away, .1 - .32 * hand + .1 * away, .47 - .16 * away), handL: V(.25, -.1, .1) });
      shoot(on(k, -1.02, .2, k.L / 2 + .62), on(k, -.42, .12, k.L / 2 - .02), 24, { shake: .25, t }); return { scene: S, focus: k.m.group.position, post: RACE };
    };
  } },
  { id: '07c-eyes', a: 36, b: 36.5, set() {
    const H = ark(), S = H.W.scene, ks = grid(H, S, 22.6), k = ks[3]; k.act = P => { P.look = -.04; P.headPitch += .05; };
    return (t, dt) => { for (const q of ks) { drive(H, q, t, dt); pusher(H, q, t, { v: 0 }); } const e = k.eye ||= headOf(k); shoot(e.clone().add(on(k, .16, .02, 1.2).sub(on(k, 0, 0, 0))), e, 13 - t, { shake: .2, t }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: '07d-faces', a: 36.5, b: 37, set() {
    const H = ark(), S = H.W.scene, ks = grid(H, S, 22.6); for (const k of ks) k.act = P => { P.headPitch += .03; };
    return (t, dt) => { for (const q of ks) { drive(H, q, t, dt); pusher(H, q, t, { v: 0 }); } shoot(H.at(26.2, -4.5, .86), H.at(22.5, -.55, .78), 30 - t, { shake: .15, t }); return { scene: S, focus: H.at(22, 0), post: RACE }; };
  } },
  { id: '08-aiziet', a: 37, b: 40, warm: .5, set() {
    const H = ark(), S = H.W.scene, ks = grid(H, S, 22.6); add(S, fx.points); ks.forEach((k, i) => { k.ride = t => ({ s: 22.6 + (t > 0 ? .5 * [1.12, 1.16, 1.2, 1.14][i] * t * t : 0), d: k.d0 }); k.look0 = i; });
    return (t, dt) => { for (const k of ks) { drive(H, k, t, dt); const off = ramp(t, 2.6, 2.9); pusher(H, k, t, { v: k.speed, step: .375, t0: k.look0 % 2 ? 0 : .375, push: 1 - off, back: off * .35 }); }
      const k = ks[3], c = k.s; fx.update(dt); shoot(H.at(c + .35 + .25 * t, -4.55, .3), H.at(c - .75 + .28 * t, -2.35, .5), 58, { shake: .5, t, tall: { from: H.at(c + .3 + .25 * t, -5.1, .4), to: H.at(c - .3 + .28 * t, -2.35, .6), fov: 76 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  // ------------------------------------------------------------ III. downhill
  { id: '09-off', a: 40, b: 43, set() {
    const H = ark(), S = H.W.scene; add(S, fx.points);
    const ks = [[juris, 1.95, 22.9, 1], [andris, .78, 25.2, 2], [ilze, -.85, 24.3, 3], [you, -1.95, 23.2, 4]].map(([l, d, s, n]) => { const k = kart(l); k.ride = t => ({ s: s + 4.4 * t + .6 * t * t, d: sway(d, n, .12)(t) }); add(S, k); return k; });
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); shoot(H.at(42.6, -.03, .2), H.at(33, 0, lerp(1.35, .75, ramp(t, .4, 2.2))), lerp(34, 52, ramp(t, 1.0, 2.8)), { shake: .25 + 1.6 * ramp(t, 1.9, 2.8), t, tall: { fov: lerp(44, 86, ramp(t, 1.0, 2.8)) } }); return { scene: S, focus: H.at(36, 0), post: RACE }; };
  } },
  { id: '10-behind', a: 43, b: 46, set() {
    const H = ark(), S = H.W.scene; add(S, fx.points); const s0 = 88, v = 13, me = kart(you); me.ride = steady(s0, v, t => .3 - 1.3 * ramp(t, .5, 2.4) + Math.sin(t * 1.3) * .2);
    const ks = [me, ...[[andris, 8.6, 13.1, .7, 1], [ilze, 5.6, 12.9, -.9, 2], [juris, 3.2, 12.75, 1.9, 3]].map(([l, g, q, d, n]) => { const k = kart(l); k.ride = steady(s0 + g, q, sway(d, n, .5)); add(S, k); return k; })]; add(S, me);
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); const s = me.s; shoot(H.at(s - 3.7, me.d * .8, 1.45), H.at(s + 5, me.d * .5, .65), 62, { roll: -me.del * .12, shake: .6, t }); return { scene: S, focus: me.m.group.position, post: { ...RACE, blur: .038 } }; };
  } },
  { id: '11-steel', a: 46, b: 49, set() {
    const H = ark(), S = H.W.scene, k = kart(you), a = kart(andris); add(S, k, a, fx.points); k.dust = 1.6; const slip = t => ramp(t, 1.45, 1.65) * (1 - ramp(t, 2.6, 3));
    k.ride = t => ({ s: 128 + 14 * t, d: 1.2 + 1.0 * Math.sin(t * 1.5) - .8 * slip(t), yaw: .2 * slip(t), slide: slip(t) }); a.ride = steady(136, 14.3, .2);
    return (t, dt) => { for (const q of [k, a]) drive(H, q, t, dt); fx.update(dt); const sl = slip(t); shoot(on(k, .94 + .1 * sl, .24, k.L / 2 + .52), on(k, .26, .13, k.L / 2 - .1), 50, { shake: 1.1, t }); return { scene: S, focus: k.m.group.position, post: { ...RACE, blur: .03 } }; };
  } },
  { id: '12-lightning', a: 49, b: 52, set() {
    const H = ark(), S = H.W.scene, me = kart(you), il = kart(ilze), ju = kart(juris); add(S, me, il, ju, fx.points);
    me.ride = t => ({ s: 499 + 10.6 * t, d: .2 - .5 * ramp(t, .3, 1.5), yaw: .05 }); il.ride = t => ({ s: 495.4 + 12.8 * t, d: 2.3 - .5 * ramp(t, .4, 1.4) + .5 * ramp(t, 1.9, 2.8), yaw: .12, slide: .35 }); ju.ride = steady(489, 10.8, 1);
    me.act = (P, t) => lookAt(me, P, on(il, 0, .8, 0), ramp(t, .9, 1.25) * (1 - ramp(t, 2.3, 2.6)), 1.5); il.act = (P, t) => lookAt(il, P, on(me, 0, .8, 0), ramp(t, 1.15, 1.45) * (1 - ramp(t, 2.1, 2.4)), 1.5);
    return (t, dt) => { for (const k of [me, il, ju]) drive(H, k, t, dt); fx.update(dt); const c = mix(on(me, 0, .5, 0), on(il, 0, .5, 0), .5); shoot(H.at(536.5, -3.3, .8), c.clone().add(V(0, .12, 0)), lerp(11, 30, Math.pow(t < 0 ? 0 : t / 3, 1.6)), { shake: .5, t, tall: { fov: lerp(16, 66, Math.pow(t < 0 ? 0 : t / 3, 1.6)) } }); return { scene: S, focus: c, post: RACE }; };
  } },
  { id: '13-pines', a: 52, b: 58, set() {
    const H = meza(), S = H.W.scene; add(S, fx.points); const ks = [[andris, 9.5, .9, 1], [ilze, 5.6, -.9, 2], [juris, 2.8, 1.0, 3], [you, 0, -.7, 4]].map(([l, g, d, n]) => { const k = kart(l); k.ride = steady(206 + g, 14 + (n - 4) * .06, sway(d, n, .5)); add(S, k); return k; });
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); const s = 206 + 14 * t, u = ease(t / 5.2); shoot(H.at(s + lerp(-15, 7.5, u), lerp(3, -3.5, u), lerp(23, .95, Math.pow(u, .8))), H.at(s + lerp(7, 3, u), lerp(0, .2, u), .5), lerp(40, 50, u), { roll: lerp(.08, 0, u), shake: .3 + .4 * u, t }); return { scene: S, focus: H.at(s + 4, 0), post: RACE }; };
  } },
  { id: '14-trunks', a: 58, b: 61, set() {
    const H = meza(), S = H.W.scene; add(S, fx.points); const ks = [[ilze, 3.1, -.2, 1], [juris, 0, .3, 2], [you, -3.0, -.3, 3]].map(([l, g, d, n]) => { const k = kart(l); k.ride = steady(640 + g, 12.6, sway(d, n, .3)); add(S, k); return k; });
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); const s = 640 + 12.6 * t; shoot(H.at(s - .8, -13.5, .85), H.at(s + .2, 0, .6), 27, { shake: .35, t, tall: { fov: 54 } }); return { scene: S, focus: H.at(s, 0), post: RACE }; };
  } },
  { id: '15-fists', a: 61, b: 64, set() {
    const H = meza(), S = H.W.scene, me = kart(you), an = kart(andris), il = kart(ilze); add(S, me, an, il, fx.points);
    me.ride = t => ({ s: HIT - 14.4 * (3 - t), d: lerp(.35, 1.33, ramp(t, .7, 1.9)) }); an.ride = t => ({ s: HIT + .35 - 13.35 * (3 - t), d: .4 }); il.ride = steady(414, 13.6, sway(-.9, 5, .4));
    an.act = (P, t) => lookAt(an, P, on(me, 0, .8, 0), ramp(t, 2.0, 2.4), 1.8);
    return (t, dt) => { for (const k of [me, an, il]) drive(H, k, t, dt); fx.update(dt); const e = on(me, .02, .93, .1); shoot(e, on(me, -.07 - .3 * ramp(t, 1.7, 2.8), .42, 2.4), 74, { roll: -me.m.group.rotation.z * .5, shake: .5, t, near: .06, tall: { to: on(me, -.07 - .95 * ramp(t, .9, 2.4), .42, 2.4), fov: 88 } }); return { scene: S, focus: me.m.group.position, post: { ...RACE, blur: .045 } }; };
  } },
  // ------------------------------------------------------------ IV. the bad moment
  { id: '16-touch', a: 64, b: 65.5, set() { const c = crash(16); return t => { const w = c.go(t); shoot(c.H.at(446.6 + 7 * w, 3.0, .42), mix(on(c.a, 0, .4, .2), on(c.b, 0, .4, 0), .28), 40, { roll: -.05, shake: 1.2 * Math.exp(-t * 6), t, tall: { to: mix(on(c.a, 0, .4, .2), on(c.b, 0, .4, 0), .5), fov: 70 } }); return { scene: c.S, focus: c.a.m.group.position, post: RACE }; }; } },
  { id: '17-quiet', a: 65.5, b: 67, set() { const c = crash(17); return t => { c.go(t); const p = c.a.m.group.position, y = c.H.yaw(446), f = V(Math.sin(y), 0, Math.cos(y)), l = V(f.z, 0, -f.x); shoot(p.clone().addScaledVector(f, -2.9 + .12 * t).addScaledVector(l, 1.0 + .1 * t).add(V(0, .55, 0)), p.clone().addScaledVector(f, 2.2).addScaledVector(l, .62).add(V(0, .42, 0)), 46, { roll: .04, tall: { to: p.clone().addScaledVector(f, .6).addScaledVector(l, .2).add(V(0, .42, 0)), fov: 64 } }); return { scene: c.S, focus: p, post: RACE }; }; } },
  { id: '18-shoe', a: 67, b: 68.5, set() { const c = crash(18); return t => { c.go(t); const f = footOf(c.a, 'Left'), y = c.a.m.group.rotation.y, F = V(Math.sin(y), 0, Math.cos(y)), l = V(F.z, 0, -F.x), g = c.a.m.group.position.y; shoot(V(f.x, g + .16, f.z).addScaledVector(F, .5).addScaledVector(l, .85 - .06 * t), V(f.x, g + .12, f.z).addScaledVector(l, -.05), 40, {}); return { scene: c.S, focus: c.a.m.group.position, post: RACE }; }; } },
  { id: '19-back', a: 68.5, b: 70, set() { const c = crash(19); return t => { c.go(t); shoot(c.H.at(459.6, 5.0, .95), on(c.a, 0, .42, .1), lerp(34, 46, ramp(t, .3, 1.4)), { shake: .3 + ramp(t, .7, 1.3), t, tall: { fov: 58 } }); return { scene: c.S, focus: c.a.m.group.position, post: RACE }; }; } },
  // ------------------------------------------------------------ V. Bastejkalns
  { id: '20-hairpin', a: 70, b: 73, set() {
    const H = bast(), S = H.W.scene; add(S, fx.points); const ks = [[andris, 7.6, -1.4, 1], [you, 4.6, -.2, 2], [ilze, 1.4, -2.0, 3], [juris, -2.2, -.6, 4]].map(([l, g, d, n]) => { const k = kart(l); k.dust = 2; const sl = t => .75 * ramp(64 + g + 9.8 * t, 62, 74); k.ride = t => ({ s: 64 + g + 9.8 * t, d: sway(d, n, .35)(t), yaw: -.36 * sl(t), slide: sl(t), del: .22 * sl(t) }); add(S, k); return k; });
    return (t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); const s = 67 + 9.8 * t; shoot(H.at(88 + .6 * t, -6.2, 10.8 - 1.2 * t), H.at(s + 4, -.6, .3), 45, { roll: .06 - .05 * t, shake: .25, t, tall: { to: H.at(s + 2.5, -.8, .3), fov: 74 }, wide: { fov: 37 } }); return { scene: S, focus: H.at(s, 0), post: RACE }; };
  } },
  { id: '21-crowd', a: 73, b: 74.5, set() {
    const H = bast(), S = H.W.scene, k = kart(you), a = kart(andris); add(S, k, a, fx.points); const fans = Array.from({ length: 16 }, (_, i) => { const f = kid({ ...FRIENDS[i % 4], driver: ['toms', 'liga', 'edgars', 'dace', 'inga', 'maris', 'peteris'][i % 7], seed: 60 + i, girl: [1, 3, 4].includes(i % 7), a: ['#c8102e', '#2b5c9e', '#e2b33a', '#3f7d52', '#d9d2c0', '#7d4a86'][i % 6], lite: false, socks: 'none', ribbon: 'none', hat: ['cap', 'none', 'knit', 'none', 'cap'][i % 5], top: ['tee', 'knit', 'flannel'][i % 3], ...([1, 3].includes(i % 7) && { top: i === 8 ? 'overalls' : 'dress', ribbon: i % 2 ? 'bows' : 'band', shoes: i % 4 ? 'keds' : 'sandals', hat: 'none' }) }, 'fan'); f.p = H.at(470.4 + i * .82 + (i % 3) * .15, 5.1 + (i % 2) * .75); f.i = i; add(S, f); return f; });
    k.ride = steady(467.6, 12.6, 1.2); a.ride = steady(463.6, 12.8, 2.6);
    return (t, dt) => { for (const q of [k, a]) drive(H, q, t, dt); fx.update(dt); const y = H.yaw(476); for (const f of fans) { const w = t * (9 + f.i % 3) + f.i * 1.9, h = Math.abs(Math.sin(t * 5.5 + f.i)) * .09; stride(f, t, { x: f.p.x, y: f.p.y + h, hop: h, z: f.p.z, yaw: y - Math.PI / 2 - .1 + Math.sin(f.i * 3) * .2, handL: V(.36 + .1 * Math.sin(w), .84, .04), handR: V(-.36 - .1 * Math.sin(w + 1), f.i % 4 === 2 ? -.1 : .84, .04), look: clamp((k.s - 475.6 - f.i * .8) * -.12, -.8, .8), tilt: Math.sin(w) * .04 }); }
      const p = 474.5 + 2.4 * t; shoot(H.at(p, -3.3, .85), H.at(lerp(p, k.s, .55), 2.4, .95), 46, { shake: .6, t, tall: { fov: 68 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: '22-left', a: 74.5, b: 76, set() {
    const H = bast(), S = H.W.scene, k = kart(you), a = kart(andris), i = kart(ilze); add(S, k, a, i, fx.points); a.ride = steady(300, 14.2, .55); k.ride = steady(296.9, 14.5, -.65); i.ride = steady(289, 14, .8);
    a.act = (P, t) => { const q = ramp(t, .3, .6) * (1 - ramp(t, 1.15, 1.45)); P.look = -1.2 * q; P.twist = -.5 * q; };
    return (t, dt) => { for (const q of [k, a, i]) drive(H, q, t, dt); fx.update(dt); shoot(H.at(a.s + 2.75, .75, .82), H.at(a.s - .8, .12, .62), 36, { shake: .7, t, tall: { to: H.at(a.s - .8, .24, .62), fov: 58 } }); return { scene: S, focus: a.m.group.position, post: RACE }; };
  } },
  { id: '23-level', a: 76, b: 79, set() {
    const H = bast(), S = H.W.scene, k = kart(you), a = kart(andris); add(S, k, a, fx.points); a.ride = t => ({ s: 392 + 14 * t, d: .56 + .1 * Math.sin(t * 2.3) }); k.ride = t => ({ s: 391.1 + 14 * t + .95 * ease(t / 2.6), d: -.52 + .1 * Math.sin(t * 2.3 + 1) }); for (const q of [k, a]) q.act = P => { P.look = 0; P.headPitch += .06; };
    return (t, dt) => { for (const q of [k, a]) drive(H, q, t, dt); fx.update(dt); const s = 392 + 14 * t; shoot(H.at(s + 3.5 - .3 * t, .1 + .5 * Math.sin(t * .8), .5), H.at(s, 0, .5), 42, { shake: .8, t, tall: { fov: 58 + 8 * t } }); return { scene: S, focus: a.m.group.position, post: RACE }; };
  } },
  { id: '24-finis', a: 79, b: 80.5, set() {
    const H = bast(), S = H.W.scene, k = kart(you), a = kart(andris); H.cityAt(H.yaw(540), 60); add(S, k, a, fx.points); const v = 14.5, end = 1.5; a.ride = t => ({ s: 503.4 - v * (end - t), d: .75 }); k.ride = t => ({ s: 503.42 - v * (end - t), d: -.75 });
    return (t, dt) => { for (const q of [k, a]) drive(H, q, t, dt); fx.update(dt); const s = 503.4 - v * (end - t); shoot(H.at(s - 4.4 - .4 * t, .1, 1.35), H.at(s + 5, 0, 1.15), 64, { shake: .8, t }); return { scene: S, focus: k.m.group.position, post: { ...RACE, blur: .055 } }; };
  } },
  { id: '25-line', a: 80.5, b: 82, warm: 0, set() { // a photograph: nothing moves but the frame closing in
    const H = bast(), S = H.W.scene, k = kart(you), a = kart(andris); add(S, k, a, fx.points); const end = 504, v = 14.5; a.ride = t => ({ s: end - a.L / 2 + v * t, d: 1.15 }); k.ride = t => ({ s: end - k.L / 2 + v * t, d: -.55 }); for (const q of [k, a]) q.act = P => { P.headPitch += .1; P.pitch += .08; };
    for (let i = 60; i >= 0; i--) { for (const q of [k, a]) drive(H, q, -i / 60, 1 / 60); fx.update(1 / 60); } const at = U.uTime.value;
    return t => { U.uTime.value = at; shoot(H.at(505.5, -4.3, 1.2), H.at(503.75, .1, .5), 45 - 2 * t); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  // ------------------------------------------------------------ coda
  { id: '26a-coast', a: 82, b: 84, set() {
    const H = bast(), S = H.W.scene; H.cityAt(H.yaw(540)); add(S, fx.points); const ks = [[you, 516.5, -.9, 1], [andris, 517.4, .7, 2], [ilze, 513.6, -2.4, 3], [juris, 512.3, 1.9, 4]].map(([l, e, d, n]) => { const k = kart(l); k.ride = t => ({ s: e - 1.35 * Math.max(0, 2.1 - t) ** 2, d, brake: t < 1.6 }); k.act = P => { P.headPitch -= .1; P.look = [0, .5, -.5, .5, -.3][n] * ease(1); }; add(S, k); return k; });
    return (t, dt) => { for (const q of ks) drive(H, q, t, dt); fx.update(dt); shoot(H.at(521.5, 1.3 - .1 * t, 1.0), H.at(513, -1.6, 1.25), 44, { shake: .2, t, tall: { to: H.at(513, -.5, 1.25), fov: 64 } }); return { scene: S, focus: H.at(514, 0), post: RACE }; };
  } },
  { id: '26b-argue', a: 84, b: 86, set() {
    const H = bast(), S = H.W.scene, me = empty(kart(you)), rest = [[andris, 514.6, 1.9, .5], [ilze, 512.6, -2.9, -.5], [juris, 510.8, 1.2, .2]].map(([l, s, d, yaw]) => { const k = empty(kart(l)); k.ride = () => ({ s, d, yaw }); add(S, k); return k; });
    add(S, me); me.ride = () => ({ s: 519.7, d: 1.0, yaw: 1.98, roll: -.3, up: .125, del: .1 }); // one side up on a block, its wheels in the air
    const block = kartBlocks()[0]; block.scale.set(.6, 2.3, 1.6); const bp = H.at(519.86, 1.0, .12); block.position.copy(bp); block.rotation.y = H.yaw(519); add(S, block);
    const who = [[you, 515.3, -.7, 2.6], [andris, 515.0, .55, -2.0], [ilze, 513.9, -1.4, 1.1], [juris, 513.7, .5, -1.0]].map(([l, s, d, a], i) => { const f = kid(l); add(S, f); f.p = H.at(s, d); f.a = H.yaw(s) + a; f.i = i; return f; });
    return (t, dt) => {
      for (const q of [me, ...rest]) drive(H, q, t, dt); const sp = 15 * (1 - Math.exp(-(t + .4) * .42)) / .42; for (const w of me.m.wheels) w.rotation.x = sp;
      for (const f of who) { const e = [1, .9, .55, .35][f.i], w = t * [6.2, 5.3, 7, 3][f.i] + f.i * 2, up = (Math.sin(w) * .5 + .5) * e; stride(f, t, { x: f.p.x, y: f.p.y, z: f.p.z, yaw: f.a, handL: V(.3 + .08 * up, -.05 + .45 * up, .16 + .16 * up), handR: V(-.3 - .1 * (1 - up) * e, -.05 + .5 * (1 - up) * e, .16 + .2 * (1 - up) * e), nod: .06 * Math.sin(w * 1.3), look: .25 * Math.sin(w * .5), tilt: .04 * Math.sin(w), lean: .06 * e }); }
      shoot(H.at(521.5, .2 - .08 * t, .5), H.at(514.6, -.3, .92), 46, { shake: .2, t, tall: { to: H.at(514.6, 1.1, 1), fov: 74 } }); return { scene: S, focus: H.at(560, 0), post: RACE };
    };
  } },
  { id: '27-up', a: 86, b: 92, set() {
    const H = hill('arkadijas', EVENING), S = H.W.scene, up = s => H.yaw(s) + Math.PI; H.cityAt(up(60) - .01, 185); const v = 1.05;
    const all = [[you, 73, .95, 1], [ilze, 71.9, -.55, 0], [andris, 70.6, 2.15, 1], [juris, 69.6, -2.0, 0]].map(([l, s0, d, i]) => { const k = kart(l), f = kid(l); hide(k.m.kid.group); add(S, k, f); k.s0 = s0; k.d0 = d; k.i = i; k.f = f; return k; });
    return (t, dt) => {
      for (const k of all) { const s = k.s0 - v * t, y = up(s), p = H.at(s, k.d0), fist = V(.17 * (k.i ? 1 : -1), -.2, -.27);
        stride(k.f, t, { x: p.x, y: p.y, z: p.z, yaw: y, v, step: .5, t0: k.i * .5, lean: .13, look: k.i ? .5 * Math.sin(t * .9 + k.s0) : -.45 * Math.sin(t * .8 + k.s0), [k.i ? 'handL' : 'handR']: fist });
        const c = H.at(s + 1.75 + k.L / 2, k.d0 + (k.i ? .12 : -.12)), G = k.m.group, hy = (o) => H.ground(c.x + Math.sin(y) * o, c.z + Math.cos(y) * o, s + 2); G.position.set(c.x, (hy(k.L / 2) + hy(-k.L / 2)) / 2, c.z); G.rotation.set(Math.atan2(hy(-k.L / 2) - hy(k.L / 2), k.L), y, 0, 'YXZ'); G.updateMatrixWorld(true);
        const h = bone(k.f.m.group, (k.i ? 'Left' : 'Right') + 'HandMiddle1'), q = k.m.kid.group.worldToLocal(h); k.hold = { L: q.clone().add(V(.01, 0, 0)), R: q.clone().add(V(-.01, 0, 0)), slack: .1 }; k.spin += v * dt / k.r; k.m.update(Math.sin(t * 1.7 + k.s0) * .05, k.spin, { dt, t, speed: 1, hold: k.hold }); }
      shoot(H.at(79.4 - .55 * t, .15, 1.15 + .22 * t), H.at(66 - .7 * t, .05, 1.35 + .12 * t), 37, { shake: .15, t, tall: { fov: 64 } }); return { scene: S, focus: H.at(60, 0), post: RACE };
    };
  } },
];

// ---------------------------------------------------------------- odds and ends for the shots above
function path(pts, u) { return new THREE.CatmullRomCurve3(pts).getPoint(clamp(u, 0, 1)); }
const bone = (g, name) => { let b; g.traverse(o => { if (o.isBone && o.name === name) b = o; }); return b.getWorldPosition(V()); };
const headOf = k => bone(k.m.kid.group, 'Head').add(V(0, .06, 0)), footOf = (k, side) => bone(k.m.kid.group, side + 'Foot');
function kartBlocks() { const w = kart(you, 'donor').m.group.children[1].material; return [-.3, .3].map(z => { const m = new THREE.Mesh(new THREE.BoxGeometry(.34, .105, .09), w); m.position.set(0, .0525, z); m.castShadow = m.receiveShadow = true; return m; }); }

// ---------------------------------------------------------------- running it
let cur = null, fps = 60;
export const film = {
  shots: SHOTS.map(({ id, a, b }) => ({ id, a, b })), ready: false,
  begin(i, rate = 60) {
    this.end(); fps = rate; const S = SHOTS[i]; seed(100 + i); fx.clear(); U.uTime.value = S.a; cur = { S, frame: null }; cur.frame = S.set();
    const warm = Math.round((S.warm ?? .8) * 60); for (let w = warm; w > 0; w--) cur.frame(-w / 60, 1 / 60);
  },
  /** Draws frame f of the shot. */
  frame(f) {
    const dt = 1 / fps, t = f / fps; U.uTime.value = cur.S.a + t; const r = cur.frame(t, f ? dt : 1e-4);
    const W = worldOf(r.scene); if (W) { W.W.update(cam, r.focus, U.uTime.value); W.city.position.y += W.cityUp; } if (f === 0) renderFrame(r.scene, cam, r.post); // (the first picture twice: shaders, shadows)
    renderFrame(r.scene, cam, r.post);
  },
  step(f) { U.uTime.value = cur.S.a + f / fps; cur.frame(f / fps, f ? 1 / fps : 1e-4); },
  end() { for (const [s, o] of props) s.remove(o); props = []; for (const u of undo.splice(0)) u(); cur = null; },
  jpeg: q => canvas.toDataURL('image/jpeg', q).slice(23), cards: (t, lang) => drawCards(document.querySelector('#cards').getContext('2d'), t, lang),
};
let active = null; const seen = new Map();
function worldOf(scene) { if (!seen.size || !seen.has(scene)) seen.set(scene, [...worldList()].find(H => H.W.scene === scene) || null); const H = seen.get(scene); if (H !== active) { active = H; H?.W.activate(); } return H; }
function* worldList() { yield* hill.all(); }

await loadGame(); resize(); await Promise.all(['500', '700'].map(w => document.fonts.load(`${w} 40px Oswald`, 'AĪŠŅž Ришта')));
film.ready = true; window.film = film; film.props = () => props; film.gaps = gaps;
const at = new URLSearchParams(location.search).get('t'); if (at != null) { const i = SHOTS.findIndex(s => +at < s.b); film.begin(i); film.frame(0); for (let f = 1; f <= (at - SHOTS[i].a) * 60; f++) film.frame(f); film.cards(+at, 'en'); }

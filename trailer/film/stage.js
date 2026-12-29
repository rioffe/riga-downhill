// The set: everything the shots need that the game itself doesn't have. Karts here run on rails (a place on the track
// for every moment), so that whatever has to happen on a beat happens on it.
import * as THREE from 'three';
import { STEP, HILLS, clamp, lerp, mulberry32, vnoise } from '../../js/sim.js';
import { loadAssets } from '../../js/assets.js';
import { quality, resize, renderFrame, U } from '../../js/render.js';
import { makeKart, makeKid, FRIENDS, pushStance, settle, plant } from '../../js/kart.js';
import { loadDriver } from '../../js/driver.js';
import { loadExpressions } from '../../js/expressions.js';
import { getWorld } from '../../js/world.js';
import { makeGarage } from '../../js/garage.js';
import { Particles } from '../../js/fx.js';
import { Trails } from '../../js/trails.js';
import { kartStats } from '../../js/sim.js';

export { THREE, U, clamp, lerp, vnoise, mulberry32, renderFrame, makeKart, makeKid, STEP };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }; // slow in, slow out
export const ramp = (t, a, b) => ease((t - a) / (b - a));
export const mix = (a, b, t) => a.clone().lerp(b, t);

/** Every shot starts from the same dice, so a frame is the same however often it is drawn. */
export const seed = n => { Math.random = mulberry32(n); };

export async function loadGame() {
  seed(1); await Promise.all([loadAssets(), loadDriver(), loadExpressions()]);
  // (the module's own `castReady` is replaced when the player's model is in, so read it now, not at import)
  await (await import('../../js/driver.js')).castReady;
  quality.set('high'); quality.q.dpr = 8; resize(); // (the game stops at 1.75; the film is drawn as large as it is asked for)
}

// ---------------------------------------------------------------- who is who (the rivals as in index.html's ROSTER)
export const LOOKS = {
  you: { who: 'boy', driver: true, seed: 3, a: '#c8102e', b: '#ffffff', stripe: 'center', num: 7, wb: 'medium', br: 'medium', bl: 'sandbag', top: 'tee', knit: 'star', cut: 'swept', hair: '#6b4423', hat: 'helmet' },
  andris: { driver: 'andris', hat: 'helmet', seed: 4, a: '#121212', b: '#d4a32a', stripe: 'twin', num: 1, wb: 'medium', br: 'large', bl: 'sandbag' },
  ilze: { driver: 'ilze', top: 'overalls', ribbon: 'bows', socks: 'stripes', hat: 'helmet', seed: 8, girl: true, hair: '#d9b36c', a: '#ffd400', b: '#1f4fbf', stripe: 'chevron', num: 11, wb: 'short', br: 'small', bl: 'light' },
  juris: { driver: 'juris', top: 'knit', knit: 'zigzag', glasses: true, hat: 'cap', seed: 6, a: '#b9bec4', b: '#0c7c7a', stripe: 'twin', num: 3, wb: 'long', br: 'medium', bl: 'brick' },
};
export { FRIENDS }; // the ones who push, as in the game

// ---------------------------------------------------------------- hills
const hills = {};
hill.all = () => Object.values(hills);
/** light: {elev, sun: offset from the track's heading, colour, power}; each lighting is a world of its own. */
export function hill(id, light = {}, winter = false, course) { // course: 'bike' or 'ski', where the way goes up as well as down
  const key = id + JSON.stringify(light) + (winter ? 'winter' : '') + (course || ''); if (hills[key]) return here = hills[key];
  seed(7); const h = HILLS.find(q => q.id === id), W = getWorld({ ...h, key, light, winter, course }), T = W.T;
  if (light.colour) W.sun.color.set(light.colour); if (light.power) W.sun.intensity = light.power;
  const city = W.scene.children.find(o => o.renderOrder === -5), endYaw = T.headingAt(T.N - 1);
  const H = {
    W, T, city, /** Turns the skyline so that the Old Town stands in this direction, this much higher than the game has it. */ cityUp: 0, cityAt(yaw, up = 0) { city.rotation.y = yaw - endYaw; H.cityUp = up; },
    /** The middle of the path at s: a smooth curve through the track's points. */
    mid(s) {
      const f = clamp(s / STEP, 0, T.N - 1.001), i = f | 0, u = f - i, p = k => clamp(i + k, 0, T.N - 1);
      const c = A => { const a = A[p(-1)], b = A[i], c = A[p(1)], d = A[p(2)]; return b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); };
      const g = A => { const a = A[p(-1)], b = A[i], c = A[p(1)], d = A[p(2)]; return .5 * (c - a) + u * (2 * a - 5 * b + 4 * c - d) + 1.5 * u * u * (3 * (b - c) + d - a); };
      const tx = g(T.px), tz = g(T.pz), l = Math.hypot(tx, tz); return { x: c(T.px), z: c(T.pz), tx: tx / l, tz: tz / l, yaw: Math.atan2(tx, tz) };
    },
    ground(x, z, s) { const q = T.sample(x, z, Math.round(s / STEP), {}); return q.h + W.lift(q.s, q.d); },
    /** The height of the ground as it is drawn. */
    floor: (x, z, s) => W.floor(x, z, Math.round(s / STEP)),
    /** A point at s along the track, d to the left, h above the ground there. */
    at(s, d = 0, h = 0) { const m = H.mid(s), x = m.x + m.tz * d, z = m.z - m.tx * d; return V(x, H.ground(x, z, s) + h, z); },
    yaw: s => H.mid(s).yaw,
  };
  return here = hills[key] = H;
}

// ---------------------------------------------------------------- sparks and dust
/** When in the film the shot began. */ export const clock = { a: 0 };
export const fx = new Particles(), trails = new Trails(); // (and what the runners of sleds leave)

// ---------------------------------------------------------------- faces
/** What can be read on a face, as amounts of the shapes in js/expressions.js. */
export const FEEL = {
  calm: { smile: .12 }, grin: { smile: .62, cheeks: .4 }, sly: { smileL: .75, smileR: .25, squint: .35, browR: .4 }, joy: { smile: .75, jaw: .24, cheeks: .55, upper: .16 }, shout: { smile: .5, jaw: .55, cheeks: .5, upper: .2, browIn: .25, browL: .3, browR: .3 },
  keen: { browDown: .6, squint: .35, press: .45 }, effort: { browDown: .8, squint: .5, sneer: .45, stretch: .45, lower: .4, jaw: .07 }, cross: { browDown: .75, sad: .6, press: .2 }, awe: { browIn: .55, browL: .5, browR: .5, wide: .45, jaw: .2, up: .25 }, start: { browIn: .5, browL: .7, browR: .7, wide: .7, jaw: .26, funnel: .15 },
};
/** From one feeling to another. */
export const between = (a, b, q) => { const r = {}; for (const k in a) r[k] = a[k] * (1 - q); for (const k in b) r[k] = (r[k] || 0) + b[k] * q; return r; };
const lid = u => u < 0 || u > .24 ? 0 : u < .08 ? ease(u / .08) : 1 - ease((u - .1) / .14); // shut quickly, open slower
/** k.feel(t): the feeling, in a shot; k.blinks: when the eyes shut, otherwise every few seconds, each in their own time; the eyes also wander a little. */
function live(k, doll, t) {
  if (!doll.mood) return; const m = { ...(k.feel ? k.feel(t) : FEEL.calm) }, n = (k.look.seed || k.look.num || 1) * 1.618, every = 2.3 + n % 1.3, w = vnoise(Math.floor(t * 1.4 + n) * 7.3 + n, 6) - .5;
  m.blink = Math.max(m.blink || 0, k.blinks ? Math.max(...k.blinks.map(b => lid(t - b))) : lid((((t + n) % every) + every) % every)); if (w > 0) m.left = (m.left || 0) + w * .35; else m.right = (m.right || 0) - w * .35; doll.mood(m);
}

// ---------------------------------------------------------------- karts on rails
const carts = new Map();
/** One kart and rider; built once per look and used again by later shots. */
export function kart(look, tag = '') {
  const key = JSON.stringify(look) + tag; if (!carts.has(key)) { seed(look.num || 5); carts.set(key, makeKart({ ...look, acts: true })); }
  const k = carts.get(key); k.group.visible = true; k.group.position.set(0, 0, 0); k.group.rotation.set(0, 0, 0); k.kid.group.visible = true; k.group.traverse(o => { if (o.userData.hid) { o.visible = true; o.userData.hid = false; } });
  return { m: k, look, L: look.sled || look.ride ? kartStats(look).L : { short: .95, medium: 1.15, long: 1.4 }[look.wb], r: look.sled || look.ride ? kartStats(look).wheelR : { small: .07, medium: .09, large: .115 }[look.br], spin: 0, speed: 0, act: null, hold: null, dust: 1, turnover: look.num || 0, ph: 0, rate: 1 };
}
export const hide = o => { o.visible = false; o.userData.hid = true; };
/**
 * Puts the kart where its rail has it at time t and moves its rope, wheels, flag and rider on by dt.
 * ride(t) -> {s, d, yaw, roll, pitch, up, del, brake, slide}: place on the track, then what is added to the natural attitude.
 */
export function drive(H, k, t, dt) {
  const e = .02, R = k.ride(t), a = k.ride(t - e), b = k.ride(t + e), T = H.T, ds = (b.s - a.s) / (2 * e), dd = (b.d - a.d) / (2 * e);
  const head = q => { const A = k.ride(q - e), B = k.ride(q + e); return Math.atan2((B.d - A.d) / (2 * e), Math.max(1, (B.s - A.s) / (2 * e))); };
  const course = H.yaw(R.s) + head(t), yaw = course + (R.yaw || 0), bend = (H.yaw(b.s) - H.yaw(a.s) + head(t + e) - head(t - e)) / Math.max(.02, Math.hypot(b.s - a.s, b.d - a.d));
  const speed = Math.hypot(ds, dd), p = H.at(R.s, R.d), L = k.L, fs = Math.sin(yaw), fc = Math.cos(yaw), g = (x, z) => H.floor(x, z, R.s);
  const hF = g(p.x + fs * L / 2, p.z + fc * L / 2), hB = g(p.x - fs * L / 2, p.z - fc * L / 2), own = k.look.ride, w = own === 'ski' ? .13 : .4, hL = g(p.x + fc * w, p.z - fs * w), hR = g(p.x - fc * w, p.z + fs * w);
  const q = k.m.group; q.position.set(p.x, (hF + hB) / 2, p.z); q.rotation.set(Math.atan2(hB - hF, L) + (R.pitch || 0), yaw, (own === 'bike' ? 0 : Math.atan2(hL - hR, w * 2)) + (R.roll || 0), 'YXZ');
  k.spin += speed * dt / k.r; k.speed = speed; k.s = R.s; k.d = R.d; k.yaw = yaw; k.R = R;
  const wob = (vnoise(t * 3.1 + (k.look.num || 0) * 9, 4) - .5) * .05 * Math.min(1, speed / 8);
  if (own === 'bike' && R.go !== 0) k.turnover += speed * dt / (k.r * 48 / { short: 22, medium: 18, long: 15 }[k.look.wb]); // the pedals, as the chain has them
  if (own === 'ski') k.turnover = Math.PI * (clock.a + t) / .6 * k.rate + k.ph; // a stride to every beat of the music
  k.del = R.del ?? (own ? clamp(-Math.atan(bend * L / (own === 'ski' ? .7 : 1)), -.42, .42) : clamp(-Math.atan(bend * L * 1.35) + wob, -.42, .42));
  k.m.update(k.del, k.spin, { dt: dt * (R.quick || 1), t: t + (k.look.num || 0), speed, steer: R.steer, brake: !!R.brake, act: P => k.act?.(P, t), hold: k.hold, ...(own && { turnover: k.turnover, effort: R.go ?? 1, free: k.free?.(t) }) });
  live(k, k.m.kid, t); q.updateMatrixWorld(true); // whichever wheel is lowest stands on the road
  const gap = settle(q, k.m.wheels, k.r, g);
  if (!R.roll) { const l = k.m.wheels.map(w => { const c = w.getWorldPosition(V()); return c.y - k.r - H.floor(c.x, c.z, R.s); }); gaps.push(['wheel', Math.min(...l), Math.max(...l), gap, k.m.wheels.map(w => { const c = w.getWorldPosition(V()); return T.sample(c.x, c.z, Math.round(R.s / STEP), {}).d; }).concat(l.map(v => v * 1000), q.rotation.z)]); } if (dt > 0) (k.m.dig ? spray : own ? () => { } : kick)(H, k, dt, R.slide || 0);
}
/** Snow off runners and heels, grooves behind, and breath, as in the game. */
function spray(H, k, dt, slide) {
  const f = V(Math.sin(k.yaw), 0, Math.cos(k.yaw)), g = k.m.group, m = H.yaw(k.s), vx = Math.sin(m) * k.speed, vz = Math.cos(m) * k.speed, R = Math.random, many = (n, put) => { for (n += R(); n > 1; n--) put(); }, h = k.m.half, p = g.position;
  trails.lay(Object.assign(k.key ||= {}, { st: { L: k.L }, th: k.yaw, x: p.x, z: p.z }), g, h, false, (x, z) => H.floor(x, z, k.s));
  for (const [i, s] of [[0, 1], [1, -1]]) {
    const x = p.x - f.x * k.L / 2 + f.z * s * h, z = p.z - f.z * k.L / 2 - f.x * s * h; many((2 + slide * 60) * k.speed * dt * k.dust, () => fx.snow(x, p.y, z, vx * .6 + f.z * s * slide, vz * .6 - f.x * s * slide, .6 + slide));
    const q = k.m.dig[i]; if (q > .6 && k.speed > 1) { const e = g.localToWorld(k.m.heels[i].clone()); many((q - .4) * k.speed * 22 * dt * k.dust, () => fx.snow(e.x, e.y, e.z, vx * .75 + f.z * s * (1 + R() * 1.6), vz * .75 - f.x * s * (1 + R() * 1.6), 1.6)); }
  }
  k.puff = (k.puff ?? R() * 1.5) - dt; if (k.puff < 0) { k.puff = 1.5 + R(); const e = k.m.kid.head.getWorldPosition(V()); for (let i = 0; i < 5; i++) fx.breath(e.x + f.x * .16, e.y - .06, e.z + f.z * .16, vx + f.x * .5, vz + f.z * .5); }
}
/** Dust and sparks, as the game makes them. */
function kick(H, k, dt, slide) {
  const f = V(Math.sin(k.yaw), 0, Math.cos(k.yaw)), m = H.yaw(k.s), vx = Math.sin(m) * k.speed, vz = Math.cos(m) * k.speed, p = k.m.group.position, R = Math.random;
  const wheel = (fr, sd) => [p.x + f.x * fr * k.L / 2 + f.z * sd * .42, p.y + .01, p.z + f.z * fr * k.L / 2 - f.x * sd * .42], chance = r => R() < r * dt * k.dust;
  for (const sd of [-1, 1]) for (const fr of slide > .5 ? [-1, 1] : [-1]) {
    if (slide > .05) { if (chance(90 * slide)) fx.sparks(...wheel(fr, sd), vx, vz, 3); if (chance(55 * slide)) fx.dust(...wheel(fr, sd), vx, vz, [.5, .48, .44]); }
    if (k.speed > 11 && chance(1.6)) fx.sparks(...wheel(fr, sd), vx, vz, 2);
    if (k.R.brake && k.speed > 1 && chance(40)) fx.dust(...wheel(.35, sd), vx, vz, [.5, .46, .4]);
  }
}
/** A point fixed to a kart, in the world. */
export const on = (k, x, y, z) => V(x, y, z).applyMatrix4(k.m.group.matrixWorld);
/** Turns a rider's head towards a point (and the shoulders a little). */
export function lookAt(k, P, target, amount = 1, most = 1.25) {
  const h = on(k, 0, k.m.tall ? 1.35 : .8, -.1), a = Math.atan2(target.x - h.x, target.z - h.z) - k.m.group.rotation.y, y = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -most, most);
  P.look = lerp(P.look || 0, y * .78, amount); P.twist = lerp(P.twist || 0, y * .22, amount);
}

// ---------------------------------------------------------------- kids on their feet
const kids = new Map();
/** The friend behind a kart, both hands on its backrest. o as in stride; back: metres fallen behind. */
export function pushOff(H, k, f, t, o) {
  const P = k.stance ||= pushStance(k.m.grab), y = k.yaw, z = P.z - (o.back || 0), p = k.m.group.position, x = p.x + Math.sin(y) * z + Math.cos(y) * P.x, w = p.z + Math.cos(y) * z - Math.sin(y) * P.x;
  stride(f, t, { x, y: H.floor(x, w, k.s), z: w, yaw: y, push: 1, stance: P, hands: k.m.grab.hands.map(h => k.m.group.localToWorld(h.clone())), ...o });
}
export function kid(look, tag = '') { const key = JSON.stringify(look) + tag; if (!kids.has(key)) { seed(look.seed || 5); kids.set(key, makeKid({ ...look, stands: true, acts: true })); } const k = kids.get(key); k.group.visible = true; return { m: k, look }; }
/**
 * One moment of standing, walking or running. o: {x, y, z, yaw, v, step (seconds a step takes), t0 (when the left foot lands), push, lean, look, handL, handR}
 * joinL, joinR: a point in the world that hand is at, as when somebody else holds it; jump: a moment of leap().
 * The foot on the ground moves back exactly as fast as the kid goes forward, as far as the leg allows.
 */
const FP = { handL: V(), handR: V(), footL: V(), footR: V(), toe: V(0, 0, 1), kneeUp: 0, kneeFwd: 1, kneeOut: .12 };
/** For checking: how far off the ground the last wheels and shoes were set down. */ export const gaps = [];
let here = null; /** The hill the kids walk on. */ export const walkOn = H => { here = H; };
export function stride(k, t, o) {
  live(k, k.m, t);
  const v = o.v || 0, step = o.step || .5, ph = Math.PI * ((t - (o.t0 || 0)) / step + .5), go = Math.min(1, v / .8), run = clamp((v - 1.2) / 1.6, 0, 1), push = o.push || 0, P = o.stance, reach = lerp(Math.min(.46, v * step / 2), Math.min(P?.reach ?? 0, v * step / 2), push);
  const sw = Math.sin(ph), cw = Math.cos(ph), bob = (run ? Math.abs(sw) * .05 * run : -Math.abs(sw) * .018 * go), hipY = lerp(.79 - .012 * go, P?.hipY ?? 0, push), idle = push * (1 - go) * (P?.reach ?? 0), foot = push * (P?.foot ?? 0), ground = -hipY + .035, high = lerp(.07 + .17 * run, P?.high ?? 0, push);
  const J = o.jump, back = J?.back || 0; k.m.group.position.set(o.x - Math.sin(o.yaw) * back, o.y + hipY + bob + (J?.h || 0), o.z - Math.cos(o.yaw) * back); k.m.group.rotation.set(0, o.yaw, 0); FP.point = J?.point || 0;
  FP.footL.set(.1, ground + Math.max(0, cw) * high * go - bob, sw * reach + idle + foot); FP.footR.set(-.1, ground + Math.max(0, -cw) * high * go - bob, -sw * reach - idle + foot);
  if (J) for (const f of [FP.footL, FP.footR]) { f.y += J.feet - J.h; f.z += back - .13 * J.kick; f.x *= 1 + .5 * J.bend; }
  FP.kneeOut = .12 + (J ? .36 * J.bend : 0);
  const arm = .12 * go + .1 * run; // arms swing against the legs
  FP.handL.set(.21, -.13 + .2 * run, .07 + .12 * run - sw * arm); FP.handR.set(-.21, -.13 + .2 * run, .07 + .12 * run + sw * arm);
  const free = push ? [FP.handL.clone(), FP.handR.clone()] : 0, hold = () => { if (push) [FP.handL, FP.handR].forEach((h, i) => h.copy(free[i]).lerp(k.m.group.worldToLocal(o.hands[i].clone()), push)); if (o.joinL) k.m.group.worldToLocal(FP.handL.copy(o.joinL)); if (o.joinR) k.m.group.worldToLocal(FP.handR.copy(o.joinR)); }; k.m.group.updateMatrixWorld(true); hold(); // both hands on the backrest
  FP.hips = (P?.hips ?? 0) * push + (o.hips || 0); FP.pitch = o.lean ?? ((P?.pitch ?? 0) * push + (.05 * go + .15 * run) * (1 - push)); FP.headPitch = -FP.pitch * .75 + (o.nod || 0); FP.twist = sw * .12 * go * (1 - push) + (o.twist || 0); FP.look = o.look || 0; FP.lean = o.tilt || 0;
  if (o.handL) FP.handL.copy(o.handL); if (o.handR) FP.handR.copy(o.handR); if (o.joinL || o.joinR) hold();
  const G = k.m.group, H = here; if (!H || o.free) { FP.sole = null; FP.toe.set(0, 0, 1); k.m.pose(FP); G.updateMatrixWorld(true); return; }
  // the shoes lie along the slope, and each comes down until its sole is on the ground, or as high above it as the step has it
  if (k.near?.H !== H || Math.hypot(k.near.x - o.x, k.near.z - o.z) > 4) { let b = 1e9, n = 0; for (let i = 0; i < H.T.N; i++) { const e = Math.hypot(H.T.px[i] - o.x, H.T.pz[i] - o.z); if (e < b) { b = e; n = i; } } k.near = { H, x: o.x, z: o.z, s: n * STEP }; }
  const s = k.near.s, hop = (o.hop || 0) + (J?.feet || 0);
  gaps.push(['shoe', ...plant(k.m, FP, (x, z) => H.floor(x, z, s), [Math.max(0, cw) * high * go + hop, Math.max(0, -cw) * high * go + hop], { flat: !go && !push, after: push || o.joinL || o.joinR ? hold : null })]); if (gaps.length > 400) gaps.length = 0;
}
/**
 * A jump on the spot, u seconds after it began: down into the knees, a push that goes out through the toes, a flight as gravity has it, and the knees again
 * to take the landing. h: how much higher the hips are than standing; feet: how far the soles are off the ground; point: how far the toes point down;
 * back: how far the seat goes back; bend: 0 to 1, how deep in the knees; kick: 0 to 1, the heels drawn up behind in the air; swing: -1 to 1, the arms, down and up. LEAP: how long it all takes.
 */
const DOWN = .32, DEEP = .3, TIP = .06, SPEED = 2, PUSH = 2 * (DEEP + TIP) / SPEED, AIR = 2 * SPEED / 9.81, SOFT = .19, LAND = 2 * (SOFT + TIP) / SPEED, RISE = .26;
export const LEAP = DOWN + PUSH + AIR + LAND + RISE;
export function leap(u) {
  const J = { h: 0, feet: 0, point: 0, back: 0, bend: 0, swing: 0, kick: 0 }, tip = .62; if (u <= 0 || u >= LEAP) return J;
  if (u < DOWN) { const q = ease(u / DOWN); J.h = -DEEP * q; J.swing = -q; }
  else if ((u -= DOWN) < PUSH) { const q = u / PUSH; J.h = -DEEP + (DEEP + TIP) * q * q; J.point = tip * ramp(q, .55, 1); J.swing = lerp(-1, 1, ease(q)); }
  else if ((u -= PUSH) < AIR) { const q = u / AIR, up = SPEED * u - 4.905 * u * u; J.h = TIP + up; J.kick = Math.sin(Math.PI * q) ** 2; J.feet = up + .09 * J.kick; J.point = lerp(tip, .4, ease(q)); J.swing = 1; }
  else if ((u -= AIR) < LAND) { const q = u / LAND; J.h = TIP - (SOFT + TIP) * (1 - (1 - q) ** 2); J.point = .4 * (1 - ramp(q, 0, .45)); J.swing = lerp(1, .1, ease(q)); }
  else { const q = ease((u - LAND) / RISE); J.h = -SOFT * (1 - q); J.swing = .1 * (1 - q); }
  J.bend = Math.max(0, -J.h) / DEEP; J.back = .1 * J.bend; return J;
}
/** The ropes of a kart with nobody on it: up over the edge of the deck and down onto the boards. */
export function restRopes(k) {
  const m = k.m, n = 26, S = 7, r = .0075, top = k.r + .0855 + r, z = k.L / 2;
  m.ropes.forEach((rope, q) => {
    const sd = q ? -1 : 1, e = V(sd * .3, .052, .012).applyQuaternion(m.front.quaternion).add(m.front.position), l = q ? .05 : 0;
    const pts = new THREE.CatmullRomCurve3([e, V(sd * .283, top + .004, z - .035), V(sd * .238, top + .003, z - .085), V(sd * .175, top, z - .19), V(sd * (.09 + l), top, z - .33), V(sd * (.05 + l * .6), top, z - .47), V(sd * .1, top, z - .575), V(sd * .165, top, z - .54), V(sd * .185, top, z - .45)], false, 'centripetal').getSpacedPoints(n - 1);
    const p = rope.geometry.attributes.position, N = rope.geometry.attributes.normal, b = V(1, 0, 0), a = V(), c = V();
    for (let i = 0; i < n; i++) { a.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize(); b.addScaledVector(a, -a.dot(b)).normalize(); c.crossVectors(a, b); for (let j = 0; j <= S; j++) { const w = j / S * Math.PI * 2, v = b.clone().multiplyScalar(Math.cos(w)).addScaledVector(c, Math.sin(w)), o = i * (S + 1) + j; N.setXYZ(o, v.x, v.y, v.z); p.setXYZ(o, pts[i].x + v.x * r, pts[i].y + v.y * r, pts[i].z + v.z * r); } }
    p.needsUpdate = N.needsUpdate = true; m.ends[q].position.copy(pts[n - 1]).y += .004;
  });
}

// ---------------------------------------------------------------- cameras
export const cam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, .05, 2000);
/** How far the frame is from 16:9 (0) towards 9:16 (TALL = 1) or 2.39:1 (WIDE = 1). */
export const SHAPE = innerWidth / innerHeight, TALL = clamp((16 / 9 - SHAPE) / (16 / 9 - 9 / 16), 0, 1), WIDE = clamp((SHAPE - 16 / 9) / (2.39 - 16 / 9), 0, 1);
/** Stands the camera at `from` looking at `to`; roll in radians; shake is how hard the hand trembles. The shots are framed for 16:9;
    `tall` and `wide` say what is different at 9:16 and 2.39:1, any of {from, to, fov, rise}, and shapes in between get something in between.
    If not told, a tall frame gets a lens 1.3 times as wide, and a wide one keeps the lens and sees more to the sides.
    rise: how far down the picture is moved, as a part of its height, as with a rising lens: less road in front, more trees above. */
export function shoot(from, to, fov = 40, { roll = 0, shake = 0, t = 0, near = .05, tall, wide } = {}) {
  const o = TALL ? { fov: Math.min(80, fov * 1.3), ...tall } : WIDE ? wide : null, q = TALL || WIDE; if (o) { if (o.from) from = from.clone().lerp(o.from, q); if (o.to) to = to.clone().lerp(o.to, q); if (o.fov) fov = lerp(fov, o.fov, q); }
  const rise = (o?.rise || 0) * q; if (rise !== (cam.userData.rise || 0)) { cam.userData.rise = rise; if (rise) cam.setViewOffset(innerWidth, innerHeight, 0, -rise * innerHeight, innerWidth, innerHeight); else cam.clearViewOffset(); }
  const n = (a, f) => (vnoise(t * f + a * 17, a) - .5) * 2; cam.up.set(0, 1, 0); cam.position.copy(from);
  if (shake) { const d = from.distanceTo(to) * shake * .012; to = to.clone().add(V(n(1, 1.7) + n(4, 7) * .3, n(2, 2.1) + n(5, 9) * .3, n(3, 1.9)).multiplyScalar(d)); }
  cam.lookAt(to); if (roll) cam.rotateZ(roll); if (cam.fov !== fov || cam.near !== near) { cam.fov = fov; cam.near = near; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true);
}
export const garage = () => garage.g ||= (seed(3), makeGarage());
export const boxOf = o => new THREE.Box3().setFromObject(o);

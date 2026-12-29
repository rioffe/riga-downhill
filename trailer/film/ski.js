// The ski film, shot by shot, as in ../SKI.md: a bar is 2.4 s, a beat .6 s, and there is a stride to every beat. Built like shots.js.
import { V, clamp, lerp, ease, ramp, THREE, hill, kart, on, lookAt, shoot, garage, fx, trails, FEEL } from './stage.js';
import { add, start } from './run.js';
import { feels, steady, sway, headOf, cast, go, portrait, fans, glow } from './ride.js';
import { drawSkiCards } from './cards-rides.js';

const { calm, grin, sly, joy, shout, keen, effort, cross, awe, start: startled } = FEEL, COLD = { winter: true, ride: 'ski', shoes: 'keds', scarf: 'yes', wb: 'medium', br: 'medium', bl: 'sandbag' };
const you = { ...COLD, who: 'girl', girl: true, driver: true, seed: 3, a: '#c8102e', b: '#ffffff', stripe: 'center', num: 7, top: 'puffer', knit: 'star', hat: 'knit', cut: 'plaits', hair: '#6b4423', ribbon: 'bows', boots: 'felt' };
const ilze = { ...COLD, driver: 'ilze', girl: true, seed: 8, a: '#ffd400', b: '#1f4fbf', stripe: 'chevron', num: 11, top: 'coat', knit: 'star', hat: 'knit', hair: '#d9b36c', ribbon: 'bows', boots: 'felt', bl: 'light' };
const juris = { ...COLD, driver: 'juris', glasses: true, seed: 6, a: '#8f979e', b: '#0c7c7a', stripe: 'twin', num: 3, top: 'sheep', hat: 'ushanka', boots: 'felt', wb: 'long' };
const liga = { ...COLD, driver: 'liga', girl: true, seed: 41, a: '#1f7a5a', b: '#f0e6cf', stripe: 'twin', num: 14, top: 'nordic', knit: 'star', hat: 'knit', hair: '#7a4a2a', boots: 'felt' };
const ALL = [ilze, juris, liga, you];
const DAY = { elev: 27, power: 5.4, colour: '#ffd2a0' }, LOW = { elev: 11, sun: .35, power: 6, colour: '#ff9d5c', haze: [.62, .50, .50], fog: .0042 }, NIGHT = { night: true, elev: 42, sun: 2.5, colour: '#a9c0ff', power: .75, haze: [.045, .06, .11], glow: [.01, .015, .03], fog: .0042 };
const ark = () => hill('arkadijas', DAY, true, 'ski'), meza = () => hill('meza', DAY, true, 'ski'), bast = () => hill('bastejkalns', DAY, true, 'ski'), dusk = () => hill('arkadijas', LOW, true, 'ski'), night = () => hill('bastejkalns', NIGHT, true, 'ski');
const RACE = { exposure: 1.42, bloom: .13, rays: .5, cool: 1 }, SHADE = { exposure: 1.75, bloom: .13, rays: .5, cool: 1 }, EVE = { exposure: 1.9, bloom: .3, rays: 0, cool: 1 }, SHED = { exposure: 1.6, bloom: .14 };
const REST = { go: 0 }, fin = H => H.T.finishS;
const GRID = [[juris, 2.5], [ilze, .85], [liga, -.85], [you, -2.5]];
const grid = (H, s) => GRID.map(([l, d]) => { const k = kart(l); k.d0 = d; k.feel = () => keen; k.ride = () => ({ s, d, go: 0 }); return k; });
/** Everybody a little out of step with everybody else. */
const team = (...list) => list.map(([l, s, v, d, more], i) => { const k = kart(l); k.ride = steady(s, v, typeof d === 'number' ? sway(d, i, .15) : d, more); k.ph = [0, .35, -.3, .55][i]; k.rate = v > 6.8 ? .5 : 1; return k; });
/** The track of somebody who went this way before. */
const track = (H, a, b, d) => { const o = new THREE.Object3D(), T = { st: { L: 1.1 } }; for (let s = a; s < b; s += .25) { const p = H.at(s, d(s)); o.position.copy(p); o.rotation.y = H.yaw(s) + Math.atan(d(s + .5) - d(s - .5)); o.updateMatrixWorld(true); trails.lay(Object.assign(T, { x: p.x, z: p.z, th: o.rotation.y }), o, .1, false, (x, z) => H.floor(x, z, s)); } };

export const SHOTS = [
  // ------------------------------------------------------------ snow, and the shed
  { id: 's01-snow', a: 0, b: 4.8, set() { // a pair of tracks; and then whoever is making it
    const H = ark(), [k] = team([liga, 338, 4.6, .2]), S = cast(H, k); H.cityAt(H.yaw(360) - .06, 20); track(H, 326, 338, () => .2); k.dust = 2;
    return (t, dt) => { go(H, [k], t, dt); const u = ease(t / 4.8); shoot(H.at(339.4, .95 - .6 * u, .24 + .85 * u), H.at(352, lerp(-.2, 0, u), .75 + .35 * u), 42, { shake: .15, t }); return { scene: S, focus: H.at(345), post: RACE }; };
  } },
  { id: 's02-wood', a: 4.8, b: 7.2, set() {
    const g = garage(), k = kart(you, 'shed'); g.enter(); g.turntable.rotation.y = .25; add(g.turntable, k); k.m.group.position.set(0, 0, -.25); glow(g, 1.2, 1.1, 1.7, 2.4);
    return (t, dt) => { k.m.update(0, 0, { dt, t, speed: 0, effort: 0, turnover: 0 }); const u = ease(t / 2.4); g.scene.updateMatrixWorld(true); shoot(on(k, lerp(.62, .72, u), lerp(.30, .42, u), lerp(1.25, .62, u)), on(k, .06, lerp(.09, .06, u), lerp(.92, .12, u)), 32, { shake: .1, t, tall: { fov: 46 } }); return { scene: g.scene, post: SHED }; };
  } },
  { id: 's03-bamboo', a: 7.2, b: 9.6, set() {
    const g = garage(), k = kart(you, 'shed'); g.enter(); g.turntable.rotation.y = .6; add(g.turntable, k); k.m.group.position.set(0, 0, -.25); glow(g, 1.6, 1.3, 1.2, 2.6);
    return (t, dt) => { k.m.update(0, 0, { dt, t, speed: 0, effort: 0, turnover: 0 }); const u = ease(t / 2.4); g.scene.updateMatrixWorld(true); shoot(on(k, lerp(1.1, 1.3, u), lerp(.62, 1.05, u), lerp(-.35, .55, u)), on(k, .26, lerp(.5, .96, u), lerp(-.14, .14, u)), 27, { shake: .1, t, tall: { fov: 44 }, wide: { to: on(k, .26, lerp(.5, 1.16, u), lerp(-.14, .14, u)), fov: 34 } }); return { scene: g.scene, post: SHED }; };
  } },
  { id: 's04-ready', a: 9.6, b: 12, set() {
    const g = garage(), k = kart(you, 'shed'); g.enter(); add(g.turntable, k); k.m.group.position.set(0, 0, -.25); glow(g, 1.6, 1.7, 2.4, 5);
    return (t, dt) => { g.turntable.rotation.y = .45 - .12 * t; k.m.kid.mood?.(feels(calm, [1.2, 1.7, joy])(t)); k.m.update(0, 0, { dt, t, speed: 0, effort: 0, turnover: 0 }); const u = ease(t / 2.4); shoot(V(1.9, 1.15, 2.95).multiplyScalar(lerp(.92, .8, u)), V(0, lerp(.76, .82, u), 0), 36, { shake: .12, t, tall: { fov: 58 } }); return { scene: g.scene, post: SHED }; };
  } },
  portrait('s05a-ilze', 12, 13.2, ark, ilze, (P, t) => { P.look += .3 * Math.max(0, Math.sin((t - .2) * 6)); P.headPitch -= .14; }, .6, feels(calm, [.25, .55, joy]), [.1], RACE),
  portrait('s05b-juris', 13.2, 14.4, ark, juris, (P, t) => { P.headPitch += lerp(.06, -.16, ramp(t, .15, .55)); }, -.6, feels(keen, [.5, .8, sly]), [.4], RACE),
  portrait('s05c-liga', 14.4, 15.6, ark, liga, (P, t) => { P.headPitch -= .14; P.look += lerp(-.4, .3, ramp(t, .15, .5)); }, .6, feels(grin, [.2, .45, joy]), [.75], RACE),
  portrait('s05d-you', 15.6, 16.8, ark, you, (P, t) => { P.headPitch -= .14 - .06 * Math.sin(clamp(t - .7, 0, .4) * 15.7); P.look -= .8 * ramp(t, .08, .28) * (1 - ramp(t, .45, .65)); }, -.6, feels(keen, [.55, .8, joy]), [.45], RACE),
  // ------------------------------------------------------------ three, two, one
  { id: 's06-line', a: 16.8, b: 18, set() {
    const H = ark(), ks = grid(H, 22.2), S = cast(H, ...ks); H.cityAt(H.yaw(24) + .05);
    return (t, dt) => { go(H, ks, t, dt); shoot(H.at(14.6 + .3 * t, -.2, 2.4), H.at(28, -.1, 1.3), 47, { shake: .15, t, tall: { from: H.at(11.5, -.1, 3), fov: 60 } }); return { scene: S, focus: H.at(22), post: SHADE }; };
  } },
  { id: 's07-tips', a: 18, b: 19.2, set() { // eight tips in a row
    const H = ark(), ks = grid(H, 22.2), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); shoot(H.at(24.5, -3.6 + .15 * t, .42), H.at(22.9, .4, .2), 40, { shake: .2, t, tall: { from: H.at(30.6, -.8 + .15 * t, .34), to: H.at(22.3, 0, 1), fov: 68 }, wide: { from: H.at(25.6, -4.7 + .15 * t, .6), to: H.at(22.6, .2, .7) } }); return { scene: S, focus: H.at(22), post: SHADE }; };
  } },
  { id: 's08-eyes', a: 19.2, b: 20.4, set() {
    const H = ark(), ks = grid(H, 22.2), k = ks[2], S = cast(H, ...ks); k.puff = 9; k.blinks = [.15]; k.feel = feels(keen, [.6, .9, grin]); k.act = P => { P.headPitch -= .1; };
    return (t, dt) => { go(H, ks, t, dt); const e = headOf(k); shoot(e.clone().add(on(k, -.2, .02, 1.5).sub(on(k, 0, 0, 0))), e, 17 - 1.5 * t, { shake: .2, t }); return { scene: S, focus: k.m.group.position, post: SHADE }; };
  } },
  { id: 's09-go', a: 20.4, b: 24, set() {
    const H = ark(), ks = grid(H, 22.2), S = cast(H, ...ks), dist = t => t < 0 ? 0 : t < 3 ? .8 * t * t : 7.2 + 4.8 * (t - 3); ks.forEach((k, i) => { k.ph = [0, .35, -.3, .55][i]; k.ride = t => ({ s: 22.2 + dist(t - i * .04), d: k.d0, go: t > 0 ? 1 : 0 }); k.feel = feels(keen, [.05, .4, effort], [2, 2.6, i % 2 ? joy : grin]); });
    return (t, dt) => { go(H, ks, t, dt); const s = 22.2 + dist(t); shoot(H.at(s + 4.9 - .3 * t, -4.6, .8), H.at(s, -.7, .9), 48, { shake: .6, t, tall: { rise: .08, from: H.at(s + 8.5, -2, 1.3), to: H.at(s, .1, 1.05), fov: 68 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  // ------------------------------------------------------------ Arkādijas parks: the stride
  { id: 's10-stride', a: 24, b: 28.8, set() {
    const H = ark(), ks = team([liga, 162, 5.2, .7], [you, 160, 5.2, -.8], [ilze, 158, 5.2, 1.9], [juris, 156.4, 5.2, -2]), S = cast(H, ...ks); ks.forEach((k, i) => { k.feel = feels([joy, keen, grin, keen][i], [2.4, 3, [grin, joy, joy, sly][i]]); });
    return (t, dt) => { go(H, ks, t, dt); const s = 161 + 5.2 * t; shoot(H.at(s + 6 - .3 * t, .6 - .3 * t, .4 + .1 * t), H.at(s - .8, 0, .95), 44, { shake: .4, t, tall: { rise: .08, from: H.at(s + 8, .2, .7), fov: 58 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 's11-profile', a: 28.8, b: 33.6, set() {
    const H = ark(), ks = team([you, 326, 5, 0], [juris, 323, 5, .9]), S = cast(H, ...ks); ks[0].feel = () => joy;
    return (t, dt) => { go(H, ks, t, dt); const s = 326 + 5 * t, u = ease((t - .6) / 3.4); shoot(H.at(s + lerp(.5, 1.5, u), -lerp(2.3, 4.6, u), lerp(.42, 1.05, u)), H.at(s - .1 - .5 * u, 0, lerp(.35, .85, u)), lerp(42, 38, u), { shake: .35, t, tall: { to: H.at(s - .1 - .5 * u, 0, lerp(.7, .9, u)), fov: 64 }, wide: { to: H.at(s - .1 - .5 * u, 0, lerp(.8, .9, u)), fov: lerp(52, 40, u) } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  // ------------------------------------------------------------ Mežaparks: with both arms, uphill, and down
  { id: 's12-above', a: 33.6, b: 38.4, set() {
    const H = meza(), ks = team(...ALL.map((l, i) => [l, 100 - i * 3.2, 7.6, [.9, -1.1, 1.2, -.5][i]])), S = cast(H, ...ks); track(H, 70, 100, () => -.4);
    return (t, dt) => { go(H, ks, t, dt); const u = ease(t / 4.6), s = 95 + 7.6 * t; shoot(H.at(s - lerp(16, 8, u), lerp(1, 2.6, u), lerp(11, 2.6, u)), H.at(s + lerp(5, 2, u), 0, .7), 48, { shake: .3, t, tall: { fov: 60 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 's13-poling', a: 38.4, b: 43.2, set() {
    const H = meza(), ks = team([ilze, 160, 7.8, .4], [you, 157.4, 7.8, -.4], [liga, 154.8, 7.8, .3]), S = cast(H, ...ks); ks.forEach((k, i) => { k.ph = -i * .5; k.feel = () => [joy, keen, grin][i]; });
    return (t, dt) => { go(H, ks, t, dt); const s = 157.6 + 7.8 * t; shoot(H.at(s + 1 * Math.sin(t * .5), -6.9, 1.3), H.at(s, 0, .85), 36, { shake: .4, t, tall: { rise: .08, from: H.at(s + 6, -6.6, 1.4), to: H.at(s + .9, 0, .9), fov: 66 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 's14-climb', a: 43.2, b: 48, set() {
    const H = meza(), ks = team([juris, 244, 2.7, .9], [you, 242.4, 2.6, -.8], [ilze, 240, 2.7, .6], [liga, 238.6, 2.7, -1.6]), S = cast(H, ...ks); ks.forEach(k => { k.feel = () => effort; k.act = P => { P.pitch += .14; P.headPitch += .02; }; });
    return (t, dt) => { go(H, ks, t, dt); const s = 243 + 2.65 * t; shoot(H.at(s + 5.8 - .15 * t, -1, .7), H.at(s - 1, .1, .95), 44, { shake: .3, t, tall: { rise: .08, to: H.at(s, .1, .95), fov: 72 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 's15-breath', a: 48, b: 52.8, set() { // the top: nothing left, and then the view
    const H = meza(), [k, o] = team([you, 266, 1.7, -.4, REST], [ilze, 263, 1.9, 1]), S = cast(H, k, o); k.feel = feels({ ...effort, jaw: .35, browDown: .3, browIn: .5, sad: .3 }, [2.4, 3, awe], [3.6, 4.2, joy]); k.blinks = [.7, 1.8, 2.7]; let puff = 0;
    k.act = (P, t) => { const q = ramp(t, 2.2, 2.9); P.pitch += .3 * (1 - q); P.headPitch += .05 * Math.sin(t * 5.2) * (1 - q) - .1 - .06 * q; P.handL.y += .02 * Math.sin(t * 5.2) * (1 - q); };
    return (t, dt) => { go(H, [k, o], t, dt); const e = headOf(k), f = V(Math.sin(k.yaw), 0, Math.cos(k.yaw)); puff -= dt; if (puff < 0 && t < 3) { puff = 1.2; for (let i = 0; i < 6; i++) fx.breath(e.x + f.x * .16, e.y - .12, e.z + f.z * .16, f.x * 2.1, f.z * 2.1); }
      shoot(e.clone().add(on(k, .6, -.02, 2.1).sub(on(k, 0, 0, 0))), e.clone().add(V(0, -.12, 0)), 28 - .8 * t, { shake: .25, t, tall: { fov: 36 }, wide: { fov: 32 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: 's16-down', a: 52.8, b: 55.2, set() {
    const H = meza(), ks = team([you, 398, 9.4, -.6, REST], [ilze, 396, 9.4, .9, REST], [liga, 393.6, 9.4, -1.6, REST], [juris, 392, 9.4, 1.6, REST]), S = cast(H, ...ks); ks.forEach((k, i) => { k.feel = feels(joy, [.5 + i * .2, .9 + i * .2, shout]); });
    return (t, dt) => { go(H, ks, t, dt); const s = 398 + 9.4 * t; shoot(H.at(s + 4.6 - .3 * t, .5, .45), H.at(s - 1.4, .05, .8), 50, { shake: .9, t, roll: .03 * Math.sin(t), tall: { rise: .08, from: H.at(s + 6.6, .3, .7), fov: 64 } }); return { scene: S, focus: H.at(s), post: { ...RACE, blur: .02 } }; };
  } },
  { id: 's17-wind', a: 55.2, b: 57.6, set() {
    const H = meza(), ks = team([juris, 618, 10, .3, REST], [you, 623, 10, -1, REST], [ilze, 627, 10, 1.1, REST]), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const s = 618 + 10 * t; shoot(H.at(s - 3.4, -.7, .85), H.at(s + 6, .25, .85), 62, { shake: .9, t, tall: { rise: .08 } }); return { scene: S, focus: H.at(s), post: { ...RACE, blur: .04 } }; };
  } },
  { id: 's18-pass', a: 57.6, b: 62.4, set() { // Ilze comes by, and lifts a pole to you
    const H = ark(), [k, a] = team([you, 322, 5, -.8], [ilze, 317.6, 6.4, .55]), S = cast(H, k, a); a.rate = 1; a.act = (P, t) => { const q = ramp(t, 2.6, 2.9) * (1 - ramp(t, 3.8, 4.1)); lookAt(a, P, on(k, 0, 1.35, 0), q); P.handR.lerp(V(-.36, .56, .24), q); P.handR.x += .06 * Math.sin(t * 13) * q; };
    k.act = (P, t) => lookAt(k, P, on(a, 0, 1.35, 0), ramp(t, 2, 2.4) * (1 - ramp(t, 4, 4.4))); a.feel = feels(keen, [1.8, 2.3, joy]); k.feel = feels(grin, [2.1, 2.4, startled], [3.2, 3.7, cross]); k.blinks = [1, 1.9, 3.3];
    return (t, dt) => { go(H, [k, a], t, dt); const s = 322 + 5 * t; shoot(H.at(s + 4.8 - .1 * t, .1, 1.15), H.at(s, -.12, .92), 42, { shake: .4, t, tall: { rise: .08, from: H.at(s + 6, .1, 1.2), fov: 58 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  // ------------------------------------------------------------ Bastejkalns
  { id: 's19-plough', a: 62.4, b: 67.2, set() { // too fast for the bend: heels out
    const H = bast(), ks = [[juris, 5, -.7], [liga, 0, .5], [you, -5.5, -.6]].map(([l, g, d], i) => { const k = kart(l), dist = t => 7.8 * t - .42 * t * t * (t > 0 ? 1 : 0); k.ride = t => ({ s: 173 + g + dist(t), d: sway(d, i, .2)(t), go: 0, brake: t > .7 + i * .35 && t < 3.6 + i * .3, slide: t > .9 && t < 3.4 ? .12 : 0 }); k.dust = 2.2; k.feel = feels(startled, [1.1 + i * .3, 1.5 + i * .3, effort], [3, 3.5, joy]); return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const s = 175 + 7.8 * t - .42 * t * t; shoot(H.at(203 + .5 * t, 3.6, 1.0), H.at(s, 0, .8), lerp(30, 58, ramp(t, 1, 3.4)), { shake: .4, t, tall: { rise: .08, from: H.at(212, 2.8, 1.3), fov: lerp(54, 74, ramp(t, 2.6, 4.4)) } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 's20-crowd', a: 67.2, b: 69.6, set() {
    const H = bast(), mid = 282, ks = team([you, mid - 11, 6.6, -.8], [ilze, mid - 12.6, 6.6, .8], [juris, mid - 15, 6.6, -1.2], [liga, mid - 16.4, 6.6, 1.3]), f = fans(H, mid - 5, 5, 8, true, .6), S = cast(H, ...ks, ...f); ks.forEach((k, i) => { k.feel = () => [joy, keen, keen, grin][i]; });
    return (t, dt) => { go(H, ks, t, dt); f.go(t); shoot(H.at(mid + 6.4, -3, 1.0), H.at(mid - 5 + 2.4 * t, 1.9, 1.05), 50, { shake: .5, t, tall: { rise: .06, from: H.at(mid + 10, -2.6, 1.1), fov: 68 } }); return { scene: S, focus: H.at(mid), post: RACE }; };
  } },
  { id: 's21-level', a: 69.6, b: 72, set() {
    const H = bast(), ks = team(...ALL.map((l, i) => [l, 430, 7.8, 0])), S = cast(H, ...ks); ks.forEach((k, i) => { k.ph = [0, 1.2, .4, 1.6][i]; k.ride = t => ({ s: 430 + 7.8 * t + .4 * Math.sin(t * 1.8 + i * 1.7), d: [2.4, .8, -.8, -2.4][i] }); k.feel = feels({ ...keen, [i % 2 ? 'left' : 'right']: .5 }, [1 + i * .1, 1.4 + i * .1, effort]); k.act = P => { P.look += [-.25, .25, -.25, .25][i]; }; });
    return (t, dt) => { go(H, ks, t, dt); const s = 430 + 7.8 * t; shoot(H.at(s + 5.6 - .4 * t, 0, .75), H.at(s, 0, .85), 48, { shake: .7, t, tall: { rise: .08, from: H.at(s + 8, 0, 1), fov: 73 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 's22-finis', a: 72, b: 76.8, set() { // the line is at 1:14.4
    const H = bast(), e = fin(H), v = 7.8, ks = ALL.map((l, i) => { const k = kart(l), at = 2.4 + [.03, .06, 0, .02][i]; k.rate = .5; k.ph = [0, 1.2, .4, 1.6][i]; k.ride = t => { const q = t - at; return { s: e - .9 + (q < 0 ? v * q : v * (1 - Math.exp(-q * 1.35)) / 1.35), d: [2.4, .8, -.8, -2.4][i], go: q < 0 ? 1 : 0 }; };
      k.act = (P, t) => { const q = ramp(t, 2.6 + i * .05, 2.95 + i * .05), w = .04 * Math.sin(t * 8 + i); P.pitch = lerp(P.pitch, .02, q); P.hips = lerp(P.hips, .02, q); P.headPitch = lerp(P.headPitch, -.12, q); P.handL.lerp(V(.40 + w, .70, .12), q); P.handR.lerp(V(-.40 + w, .70, .12), q); }; k.feel = feels(effort, [2.4 + i * .04, 2.7 + i * .04, shout], [3.9, 4.4, joy]); return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const u = ease((t - 2.2) / 2.2); shoot(H.at(e + 12.2, .7, .95), H.at(e - 1 + 5 * u, 0, lerp(2.1, 1.25, u)), lerp(34, 44, u), { shake: .35, t, tall: { rise: .08, fov: 78 } }); return { scene: S, focus: H.at(e), post: RACE }; };
  } },
  // ------------------------------------------------------------ the way home
  { id: 's23-file', a: 76.8, b: 81.6, set() { // the sun is going; they go one behind the other, in the same track
    const H = dusk(), ks = team([ilze, 329, 3.8, () => 0], [you, 326.4, 3.8, () => 0], [juris, 323.8, 3.8, () => 0], [liga, 321.2, 3.8, () => 0]), S = cast(H, ...ks); ks.forEach((k, i) => { k.ph = -i * .25; k.feel = () => [grin, joy, calm, grin][i]; });
    return (t, dt) => { go(H, ks, t, dt); const s = 325 + 3.8 * t; shoot(H.at(s + 7.4 - .2 * t, -3.7, 1.0), H.at(s - .2, .1, .95), 42, { shake: .15, t, tall: { rise: .08, from: H.at(s + 8.6, -1.6, 1.3), fov: 54 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 's24-lamps', a: 81.6, b: 91.2, set() {
    const H = night(), e = fin(H) + 9, ks = team([liga, e, 3.6, .9], [you, e + .8, 3.6, -.9], [juris, e + 4.4, 3.6, 2.1], [ilze, e + 5.2, 3.6, -2.1]), S = cast(H, ...ks); ks.forEach((k, i) => { k.ph = i * .25; }); H.cityAt(H.yaw(e + 20) + .02, 60);
    return (t, dt) => { go(H, ks, t, dt); const u = ease(t / 9.6), s = e + 3 * t; shoot(H.at(s - 4.6, .1, 1.4 + .5 * u), H.at(s + 10, 0, 3.1 + .8 * u), 50, { shake: .12, t, tall: { fov: 64 } }); return { scene: S, focus: H.at(s), post: EVE }; };
  } },
];
await start(SHOTS, drawSkiCards);

// The bicycle film, shot by shot, as in ../BIKE.md: a bar is 1.5 s. Built like shots.js.
import { V, clamp, lerp, ease, ramp, LOOKS, hill, kart, hide, on, lookAt, shoot, garage, FEEL } from './stage.js';
import { add, undo, start } from './run.js';
import { feels, steady, sway, headOf, cast, go, portrait, fans, glow } from './ride.js';
import { drawBikeCards } from './cards-rides.js';

const { calm, grin, sly, joy, shout, keen, effort, cross, awe, start: startled } = FEEL, RIDE = { ride: 'bike', wb: 'medium', br: 'medium', bl: 'sandbag' };
const you = { ...LOOKS.you, ...RIDE }, ilze = { ...LOOKS.ilze, ...RIDE }, andris = { ...LOOKS.andris, ...RIDE };
const inga = { ...RIDE, driver: 'inga', top: 'flannel', ribbon: 'bows', socks: 'star', hat: 'knit', knit: 'stripes', seed: 9, girl: true, hair: '#a5441c', a: '#ff7a1a', b: '#1d2b4f', stripe: 'split', num: 5 };
const ALL = [you, ilze, andris, inga];
const EVENING = { elev: 13, sun: .3, colour: '#ffab5c', power: 7, haze: [.70, .55, .42], fog: .0036 };
const ark = () => hill('arkadijas', {}, false, 'bike'), meza = () => hill('meza', {}, false, 'bike'), bast = () => hill('bastejkalns', {}, false, 'bike'), dusk = () => hill('arkadijas', EVENING, false, 'bike'), town = () => hill('bastejkalns', EVENING, false, 'bike');
const RACE = { exposure: 1.3, bloom: .1, rays: .38 }, SHED = { exposure: 1.6, bloom: .14 };

const GRID = [[inga, 2.4], [ilze, .8], [andris, -.8], [you, -2.4]];
const grid = (H, s) => GRID.map(([l, d]) => { const k = kart(l); k.d0 = d; k.turnover = 1.1; k.feel = () => keen; k.ride = () => ({ s, d, go: 0 }); return k; });
/** Bicycles on the turntable, another every `every` seconds; the last of them with somebody on it. */
const parade = (id, a, b, list, from, to) => ({ id, a, b, set() {
  const g = garage(); g.enter(); glow(g, 1.6, 1.7, 2.4, 6); const every = (b - a) / list.length, ks = list.map((l, i) => { const k = kart(l, 'shed' + i); add(g.turntable, k); k.m.group.position.set(0, 0, -.05); k.turnover = 1.1; if (i < list.length - 1) hide(k.m.kid.group); return k; });
  return (t, dt) => { const n = clamp(Math.floor(t / every + 1e-6), 0, list.length - 1); ks.forEach((k, i) => { k.m.group.visible = i === n; }); const k = ks[n]; k.m.kid.mood?.(feels(calm, [b - a - every, b - a - .3, grin])(t)); g.turntable.rotation.y = lerp(from, to, t / (b - a)); k.m.update(Math.sin(t * 1.4) * .14, 0, { dt, t, speed: 0, turnover: k.turnover });
    const u = ease((t - every * 2) / every), h = lerp(.55, .78, u); shoot(V(1.55, lerp(.8, 1.2, u), 2.35).multiplyScalar(lerp(.86, 1.14, u)), V(0, h, 0), 36, { shake: .12, t, tall: { fov: 62 } }); return { scene: g.scene, post: SHED }; };
} });
const paint = (l, a, b, stripe, num) => ({ ...l, a, b, stripe, num });
const fin = H => H.T.finishS, flat = { go: 0 };

export const SHOTS = [
  // ------------------------------------------------------------ the shed
  { id: 'b01-wheel', a: 0, b: 3, set() { // somebody has spun the back wheel to see if it runs true
    const g = garage(), k = kart(you, 'bare'); g.enter(); g.turntable.rotation.y = 0; hide(k.m.kid.group); add(g.turntable, k); k.m.group.position.set(0, 0, -.05); glow(g, -1.5, .9, -1.3, 2.6); let sp = 0;
    return (t, dt) => { sp += dt * 9 * Math.exp(-Math.max(0, t) * .25); k.m.update(0, sp, { dt, t, speed: 0, turnover: 1.1 }); const u = ease(t / 3); shoot(V(lerp(-.62, -.95, u), lerp(.22, .5, u), lerp(-1.02, -.95, u)), V(0, lerp(.30, .36, u), lerp(-.58, -.36, u)), 34, { shake: .15, t, tall: { fov: 48 } }); return { scene: g.scene, post: SHED }; };
  } },
  { id: 'b02-bell', a: 3, b: 6, set() {
    const g = garage(), k = kart(you, 'bare'); g.enter(); g.turntable.rotation.y = 0; hide(k.m.kid.group); add(g.turntable, k); k.m.group.position.set(0, 0, -.05); glow(g, -1.2, 1.7, 1.3, 3.2);
    return (t, dt) => { k.m.update(.12 * Math.sin(t * 1.2), 0, { dt, t, speed: 0, turnover: 1.1 }); const u = ease(t / 3), q = Math.exp(-Math.max(0, t) * 5) * Math.sin(t * 90) * .002; shoot(V(lerp(-.62, -.72, u), lerp(1.16, 1.26, u), lerp(.62, 1.0, u)), V(lerp(-.2, -.06, u) + q, lerp(1.0, .93, u), .24), lerp(24, 32, u), { shake: .1, t, tall: { fov: 46 } }); return { scene: g.scene, post: SHED }; };
  } },
  parade('b03-orlyonok', 6, 9, [paint(you, '#1f4fbf', '#ffd400', 'twin', 24), paint(you, '#0f5132', '#e9d8a6', 'split', 9), paint(you, '#121212', '#d4a32a', 'center', 1), you], -.8, -.42),
  parade('b04-lastochka', 9, 12, [paint(inga, '#7fb6d9', '#ffffff', 'center', 12), paint(inga, '#c8102e', '#ffffff', 'twin', 3), paint(inga, '#ffd400', '#1f4fbf', 'twin', 11), inga], 1.95, 1.3),
  portrait('b05a-ilze', 12, 13.5, ark, ilze, (P, t) => { P.look += .3 * Math.max(0, Math.sin((t - .2) * 6)); P.headPitch -= .05; }, .6, feels(calm, [.3, .65, joy]), [.12, 1.2], RACE),
  portrait('b05b-andris', 13.5, 15, ark, andris, (P, t) => { P.headPitch += lerp(.16, -.08, ramp(t, .15, .6)); }, -.6, feels(keen, [.6, 1, sly]), [.5], RACE),
  portrait('b05c-inga', 15, 16.5, ark, inga, (P, t) => { P.look += lerp(-.5, .35, ramp(t, .2, .6)); }, .6, feels(cross, [.6, 1, sly]), [.45], RACE),
  portrait('b05d-you', 16.5, 18, ark, you, (P, t) => { const q = ramp(t, .1, .35) * (1 - ramp(t, .6, .85)); P.look += lerp(-.1, -.95, q); P.twist -= .2 * q; P.headPitch += .06 * Math.sin(clamp(t - 1, 0, .4) * 15.7); }, -.6, feels(keen, [.7, .95, joy]), [.62], RACE),
  // ------------------------------------------------------------ three, two, one
  { id: 'b06-line', a: 18, b: 19.5, set() {
    const H = ark(), ks = grid(H, 22.4), S = cast(H, ...ks); H.cityAt(H.yaw(24) + .05);
    return (t, dt) => { go(H, ks, t, dt); shoot(H.at(14.8 + .3 * t, -.2, 2.4), H.at(28, -.1, 1.35), 47, { shake: .15, t, tall: { from: H.at(11.5, -.1, 3), fov: 60 } }); return { scene: S, focus: H.at(22), post: RACE }; };
  } },
  { id: 'b07-pedal', a: 19.5, b: 21, set() { // the foot comes round to where it can push from
    const H = ark(), ks = grid(H, 22.4), k = ks[3], S = cast(H, ...ks);
    return (t, dt) => { k.turnover = lerp(-.7, .75, ease((t - .1) / .9)); go(H, ks, t, dt); shoot(on(k, 1.25, .34, .55 - .06 * t), on(k, .05, .36, .02), 34, { shake: .25, t, tall: { fov: 48 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: 'b08-eyes', a: 21, b: 22.5, set() {
    const H = ark(), ks = grid(H, 22.4), k = ks[1], S = cast(H, ...ks); k.blinks = [.15]; k.feel = feels(keen, [.8, 1.1, grin]); k.act = P => { P.headPitch -= .05; };
    return (t, dt) => { go(H, ks, t, dt); const e = headOf(k); shoot(e.clone().add(on(k, .2, .02, 1.5).sub(on(k, 0, 0, 0))), e, 17 - 1.2 * t, { shake: .2, t }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: 'b09-go', a: 22.5, b: 25.5, set() {
    const H = ark(), ks = grid(H, 22.4), S = cast(H, ...ks), dist = t => t < 0 ? 0 : t < 2.6 ? 1.15 * t * t : 7.77 + 5.98 * (t - 2.6); ks.forEach((k, i) => { k.ride = t => ({ s: 22.4 + dist(t - i * .05), d: k.d0, go: t > 0 ? 1 : 0 }); k.feel = feels(keen, [.05, .4, effort], [1.6, 2.2, i % 2 ? joy : grin]); });
    return (t, dt) => { go(H, ks, t, dt); const s = 22.4 + dist(t); shoot(H.at(s + 4.2 - .4 * t, -4.9, .8), H.at(s - .1, -.8, .95), 42, { shake: .7, t, tall: { rise: .08, from: H.at(s + 8.5, -2, 1.3), to: H.at(s, .1, 1.1), fov: 68 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  // ------------------------------------------------------------ Arkādijas parks
  { id: 'b10-out', a: 25.5, b: 30, set() {
    const H = ark(), ks = [[ilze, 0, .8], [you, -1.7, -.8], [andris, -3.1, 2], [inga, -4.4, -2]].map(([l, g, d], i) => { const k = kart(l); k.ride = steady(158 + g, 7.2, sway(d, i, .15)); k.feel = feels([joy, keen, keen, grin][i], [2, 2.6, [grin, joy, sly, joy][i]]); return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const s = 158 + 7.2 * t; shoot(H.at(s + 5.2 - .35 * t, .9 - .5 * t, .42 + .12 * t), H.at(s - 1, 0, .98), 46, { shake: .5, t, tall: { rise: .08, from: H.at(s + 7.5, .2, .7), fov: 60 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'b11-chase', a: 30, b: 33, set() {
    const H = ark(), ks = [[you, 0, -.5], [ilze, 5.4, .9], [inga, 8.2, -1.2], [andris, 3, 2]].map(([l, g, d], i) => { const k = kart(l); k.ride = steady(218 + g, 9, sway(d, i + 1)); return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const s = 218 + 9 * t; shoot(H.at(s - 4.1, -.2, 1.9 - .15 * t), H.at(s + 6, .1, .95), 56, { shake: .6, t, tall: { rise: .08 } }); return { scene: S, focus: H.at(s), post: { ...RACE, blur: .02 } }; };
  } },
  { id: 'b12-pedals', a: 33, b: 36, set() { // one gear and two legs
    const H = ark(), k = kart(ilze), o = kart(andris), S = cast(H, k, o); k.ride = steady(330, 6.5, .5); o.ride = steady(328.2, 6.6, 2.1); k.feel = () => joy;
    return (t, dt) => { go(H, [k, o], t, dt); const u = ease((t - 1.2) / 1.6); shoot(on(k, -lerp(1.45, 2.5, u), lerp(.36, .95, u), lerp(.35, .9, u)), on(k, 0, lerp(.34, .86, u), lerp(-.05, 0, u)), lerp(38, 42, u), { shake: .35, t, tall: { fov: 60 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  // ------------------------------------------------------------ Mežaparks: up, and what comes after up
  { id: 'b13-above', a: 36, b: 39, set() {
    const H = meza(), ks = ALL.map((l, i) => { const k = kart(l); k.ride = steady(112 - i * 2.9, 8.8, sway([.9, -1.1, 1.3, -.5][i], i, .3)); return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const u = ease(t / 3), s = 107 + 8.8 * t; shoot(H.at(s - lerp(15, 8, u), lerp(1, 2.6, u), lerp(10, 2.8, u)), H.at(s + lerp(5, 2, u), 0, .8), 48, { shake: .3, t, tall: { fov: 60 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'b14-trunks', a: 39, b: 42, set() {
    const H = meza(), ks = [andris, you, inga].map((l, i) => { const k = kart(l); k.ride = steady(182 - i * 2.3, 8.2, sway([.4, -.4, .3][i], i, .2)); k.feel = () => [keen, joy, grin][i]; return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const s = 180 + 8.2 * t; shoot(H.at(s + .8 * Math.sin(t * .6), -6.9, 1.35), H.at(s, 0, .95), 35, { shake: .4, t, tall: { rise: .08, from: H.at(s + 6, -6.6, 1.4), to: H.at(s + .4, 0, .95), fov: 62 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'b15-climb', a: 42, b: 45, set() {
    const H = meza(), ks = [[inga, 0, .9], [you, -1.8, -.7], [andris, -4, .5], [ilze, -5.4, -1.5]].map(([l, g, d], i) => { const k = kart(l); k.ride = t => ({ s: 250 + g + 3.3 * t - .12 * t * t, d: d + .16 * Math.sin(t * 2.2 + i) }); k.feel = () => effort; k.act = P => { const w = Math.sin(k.turnover); P.lean += .11 * w; P.pitch += .16; P.headPitch += .04; }; return k; }), S = cast(H, ...ks); // out of the shoulders, one side and then the other
    return (t, dt) => { go(H, ks, t, dt); const s = 250 + 3.3 * t; shoot(H.at(s + 5.6 - .2 * t, -.9, .62), H.at(s - 1.2, .1, 1.0), 36, { shake: .3, t, tall: { rise: .04, fov: 58 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'b16-breath', a: 45, b: 48, set() {
    const H = meza(), k = kart(you), o = kart(ilze), S = cast(H, o, k); k.ride = t => ({ s: 262 + 2.5 * t - .12 * t * t, d: -.4 + .1 * Math.sin(t * 2) }); o.ride = steady(259, 3, 1.1); k.feel = feels(effort, [.9, 1.3, { ...effort, jaw: .3, browIn: .3 }], [2.1, 2.6, awe]); k.blinks = [.8, 1.7]; o.feel = () => grin;
    k.act = (P, t) => { P.pitch += .12; P.lean += .08 * Math.sin(k.turnover); P.headPitch += .14 * Math.sin(t * 5) * (1 - ramp(t, 1.8, 2.2)) * .5 - .1 * ramp(t, 2, 2.5); };
    return (t, dt) => { go(H, [k, o], t, dt); const e = headOf(k); shoot(e.clone().add(on(k, .55, -.05, 1.9).sub(on(k, 0, 0, 0))), e.clone().add(V(0, -.09, 0)), 28 - 1.5 * t, { shake: .3, t, tall: { fov: 36 }, wide: { fov: 32 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: 'b17-down', a: 48, b: 51, set() {
    const H = meza(), ks = [[you, 0, -.6], [ilze, -2, .9], [inga, -4.2, .15], [andris, -5.6, 2.2]].map(([l, g, d], i) => { const k = kart(l); k.ride = steady(386 + g, 11, sway(d, i, .2), flat); k.feel = feels(joy, [.8 + i * .3, 1.2 + i * .3, shout]); return k; }), S = cast(H, ...ks); // nobody pedals
    return (t, dt) => { go(H, ks, t, dt); const s = 386 + 11 * t; shoot(H.at(s + 4.4 - .3 * t, .5, .5), H.at(s - 1.4, .05, .92), 50, { shake: .9, t, roll: .03 * Math.sin(t), tall: { rise: .08, from: H.at(s + 6.6, .3, .7), fov: 64 } }); return { scene: S, focus: H.at(s), post: { ...RACE, blur: .02 } }; };
  } },
  { id: 'b18-wind', a: 51, b: 54, set() {
    const H = meza(), ks = [[inga, 0, .3], [you, 5, -1], [ilze, 9, 1.1]].map(([l, g, d], i) => { const k = kart(l); k.ride = steady(616 + g, 11.6, sway(d, i, .3), flat); return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const s = 616 + 11.6 * t; shoot(H.at(s - 3.2, -.7, 1.0), H.at(s + 6, .25, .95), 64, { shake: .9, t, tall: { rise: .08 } }); return { scene: S, focus: H.at(s), post: { ...RACE, blur: .045 } }; };
  } },
  { id: 'b19-pass', a: 54, b: 57, set() { // a bell behind you; she goes by, waving
    const H = ark(), k = kart(you), a = kart(ilze), S = cast(H, k, a); k.ride = steady(322, 7, -.75); a.ride = t => ({ s: 319.2 + 8.6 * t, d: .62 }); a.free = t => [0, t > 1.5 && t < 2.85];
    a.act = (P, t) => { const q = ramp(t, 1.5, 1.8) * (1 - ramp(t, 2.6, 2.85)); lookAt(a, P, on(k, 0, 1.35, 0), q); if (q > 0) { P.handR.lerp(V(-.42, .5, .2), q); P.handR.x += .09 * Math.sin(t * 15.7) * q; P.ropeR.set(0, -1, .1); } }; k.act = (P, t) => lookAt(k, P, on(a, 0, 1.35, 0), ramp(t, .9, 1.2) * (1 - ramp(t, 2.6, 2.9)));
    a.feel = feels(keen, [.9, 1.3, joy]); k.feel = feels(grin, [.95, 1.2, startled], [2, 2.4, cross]); k.blinks = [.8, 2];
    return (t, dt) => { go(H, [k, a], t, dt); const s = 322 + 7 * t; shoot(H.at(s + 5.3 - .1 * t, .1, 1.15), H.at(s, -.12, 1.0), 38, { shake: .5, t, tall: { rise: .08, from: H.at(s + 5.8, .1, 1.2), fov: 58 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  { id: 'b20-after', a: 57, b: 60, set() { // right, then
    const H = ark(), k = kart(you), a = kart(ilze), S = cast(H, k, a); k.ride = t => ({ s: 344 + 7 * t + .55 * t * t, d: -.6 }); a.ride = steady(349.5, 9, .6); k.feel = feels(cross, [.7, 1.1, effort]); k.act = (P, t) => { const q = ramp(t, .6, 1); P.pitch += .2 * q; P.lean += .09 * q * Math.sin(k.turnover); };
    return (t, dt) => { go(H, [k, a], t, dt); shoot(on(k, -1.7 + .2 * t, 1.0, -1.7 - .25 * t), on(k, .25, 1.0, 1.4), 48, { shake: .7, t, tall: { to: on(k, .75, 1.0, 1.4), fov: 72 } }); return { scene: S, focus: k.m.group.position, post: RACE }; };
  } },
  // ------------------------------------------------------------ Bastejkalns
  { id: 'b21-bend', a: 60, b: 63, set() {
    const H = bast(), ks = [[andris, 5.4, -.9], [ilze, 2.6, .5], [you, 0, -.6], [inga, -2.8, .8]].map(([l, g, d], i) => { const k = kart(l); k.ride = steady(178 + g, 8.6, sway(d, i + 2, .25)); k.feel = () => keen; return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const s = 181 + 8.6 * t; shoot(H.at(202 + .5 * t, 4.9, 1.2), H.at(s, 0, .9), lerp(34, 46, ramp(t, .8, 2.6)), { shake: .4, t, tall: { rise: .08, from: H.at(208, 3.4, 1.3), fov: lerp(56, 76, ramp(t, 1.4, 2.8)) } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'b22-crowd', a: 63, b: 66, set() {
    const H = bast(), mid = 282, ks = [[you, 0, -.8], [ilze, -1.4, .8], [andris, -4, -1.2], [inga, -5.4, 1.4]].map(([l, g, d], i) => { const k = kart(l); k.ride = steady(mid - 15 + g, 8.4, sway(d, i, .2)); k.feel = () => [joy, keen, keen, grin][i]; return k; }), f = fans(H, mid - 5, 5, 8, false, .75), S = cast(H, ...ks, ...f);
    return (t, dt) => { go(H, ks, t, dt); f.go(t); shoot(H.at(mid + 6.4, -3.3, 1.05), H.at(mid - 5 + 2.4 * t, 1.9, 1.1), 50, { shake: .5, t, tall: { rise: .06, from: H.at(mid + 10, -2.6, 1.1), fov: 68 } }); return { scene: S, focus: H.at(mid), post: RACE }; };
  } },
  { id: 'b23-side', a: 66, b: 69, set() {
    const H = bast(), ks = ALL.map((l, i) => { const k = kart(l); k.ride = t => ({ s: 320 + 8.8 * t + [.9, 0, -.7, .3][i] * Math.sin(t * .9 + i), d: [-1.8, -.6, .6, 1.8][i] }); k.feel = feels(keen, [1.4 + i * .2, 1.8 + i * .2, [effort, joy, sly, effort][i]]); k.act = P => { P.pitch += .14; }; return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const s = 320 + 8.8 * t; shoot(H.at(s + 2.6 - .5 * t, -4.3, 1.3), H.at(s + .1, -.3, 1.12), 34, { shake: .6, t, tall: { from: H.at(s + 3.2 - .5 * t, -5.4, 1.35), fov: 60 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'b24-level', a: 69, b: 73.5, set() {
    const H = bast(), ks = ALL.map((l, i) => { const k = kart(l); k.ride = t => ({ s: 420 + 9.6 * t + [.5, .3, -.3, -.5][i] * Math.sin(t * 1.3 + i * 1.7), d: [-1.95, -.65, .65, 1.95][i] }); k.feel = feels({ ...keen, [i % 2 ? 'left' : 'right']: .5 }, [2 + i * .12, 2.5 + i * .12, effort]); k.act = P => { P.pitch += .16; P.look += [.3, -.3, .3, -.3][i]; P.lean += .06 * Math.sin(k.turnover); }; return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const s = 420 + 9.6 * t; shoot(H.at(s + 5 - .3 * t, .3 * Math.sin(t * .7), .8 + .1 * t), H.at(s, 0, 1), 48, { shake: .8, t, tall: { rise: .08, from: H.at(s + 7.6, 0, 1), fov: 66 } }); return { scene: S, focus: H.at(s), post: RACE }; };
  } },
  { id: 'b25-finis', a: 73.5, b: 78, set() { // the line is at 1:15; then everybody lets go of the bars
    const H = bast(), e = fin(H), v = 9.6, ks = ALL.map((l, i) => { const k = kart(l), at = 1.5 + [.03, 0, .05, .02][i]; k.ride = t => { const q = t - at; return { s: e - .8 + (q < 0 ? v * q : v * (1 - Math.exp(-q * .62)) / .62), d: [-1.95, -.65, .65, 1.95][i], go: q < 0 ? 1 : 0 }; };
      k.free = t => t > 1.75 + i * .06 ? [1, 1] : [0, 0]; k.act = (P, t) => { const q = ramp(t, 1.75 + i * .06, 2.1 + i * .06), w = .05 * Math.sin(t * 8 + i); P.pitch = lerp(P.pitch + .1, .02, q); P.headPitch = lerp(P.headPitch, -.1, q); P.hips = lerp(P.hips, .05, q); if (q > 0) { P.handL.lerp(V(.38 + w, .74, .1), q); P.handR.lerp(V(-.38 + w, .74, .1), q); P.ropeL.set(0, -1, 0); P.ropeR.set(0, -1, 0); } }; k.feel = feels(effort, [1.5 + i * .04, 1.8 + i * .04, shout], [3, 3.6, joy]); return k; }), S = cast(H, ...ks);
    return (t, dt) => { go(H, ks, t, dt); const u = ease((t - 1.5) / 3); shoot(H.at(e + 11.5 + 7.5 * u, .9, 1.0), H.at(e - 1 + 9 * u, 0, lerp(1.9, 1.35, u)), lerp(34, 42, u), { shake: .35, t, tall: { rise: .08, fov: 72 } }); return { scene: S, focus: H.at(e), post: RACE }; };
  } },
  // ------------------------------------------------------------ the way home
  { id: 'b26-home', a: 78, b: 82.5, set() {
    const H = dusk(), ks = [[you, 0, -.75], [ilze, .5, .55], [inga, -2.6, 1.5], [andris, -3, -1.7]].map(([l, g, d], i) => { const k = kart(l); k.ride = steady(322 + g, 3.7, sway(d, i, .2), i === 0 ? flat : {}); k.feel = () => [joy, grin, grin, calm][i]; return k; }), S = cast(H, ...ks), [k, o] = ks;
    k.free = t => t > .7 ? [1, 1] : [0, 0]; k.act = (P, t) => { const q = ramp(t, .7, 1.6), w = .05 * Math.sin(t * 2.6); P.pitch = lerp(P.pitch, .04, q); P.hips = lerp(P.hips, .05, q); P.headPitch = lerp(P.headPitch, -.05, q); if (q > 0) { P.handL.lerp(V(.56, .3 + w, .06), q); P.handR.lerp(V(-.56, .3 - w, .06), q); P.ropeL.set(0, -.3, 1); P.ropeR.set(0, -.3, 1); } }; o.act = (P, t) => lookAt(o, P, on(k, 0, 1.4, 0), .8 * ramp(t, 1, 1.6)); // look, no hands
    return (t, dt) => { go(H, ks, t, dt); const s = 322 + 3.7 * t; shoot(H.at(s + 5.3 - .15 * t, -1.6, 1.15), H.at(s - .3, .05, 1.08), 40, { shake: .2, t, tall: { rise: .08, fov: 72 } }); return { scene: S, focus: H.at(s), post: { ...RACE, exposure: 1.45 } }; };
  } },
  { id: 'b27-sunset', a: 82.5, b: 90, set() {
    const H = town(), e = fin(H) + 9, ks = [[ilze, 0, .7], [you, .6, -.7], [andris, 3, 1.9], [inga, 3.6, -1.9]].map(([l, g, d], i) => { const k = kart(l); k.ride = steady(e + g, 4.1, sway(d, i, .25)); return k; }), S = cast(H, ...ks); H.cityAt(H.yaw(e + 20) + .02, 60);
    return (t, dt) => { go(H, ks, t, dt); const u = ease(t / 7.5), s = e + 3.5 * t; shoot(H.at(s - 4.4, .1, 1.3 + .5 * u), H.at(s + 10, 0, 3.1 + .7 * u), 50, { shake: .15, t, tall: { fov: 64 } }); return { scene: S, focus: H.at(s), post: { ...RACE, exposure: 1.45 } }; };
  } },
];
await start(SHOTS, drawBikeCards);

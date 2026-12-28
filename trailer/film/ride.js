// What the bicycle film and the ski film have in common.
import { V, THREE, lerp, ease, ramp, vnoise, kart, kid, drive, stride, leap, on, shoot, fx, trails, FRIENDS, FEEL, between } from './stage.js';
import { add } from './run.js';

/** One feeling after another: the first, then from a to b seconds into the shot the next one, and so on. */
export const feels = (first, ...then) => t => then.reduce((m, [a, b, next]) => between(m, next, ramp(t, a, b)), first);
export const steady = (s0, v, d = 0, more = {}) => t => ({ s: s0 + v * t, d: typeof d === 'function' ? d(t) : d, ...more });
export const sway = (d, k, w = .2) => t => d + (vnoise(t * .4 + k * 7, k) - .5) * 2 * w;
export const bone = (g, name) => { let b; g.traverse(o => { if (o.isBone && o.name === name) b = o; }); return b.getWorldPosition(V()); };
export const headOf = k => bone(k.m.kid.group, 'Head').add(V(0, .06, 0));
export const cast = (H, ...list) => { add(H.W.scene, ...list, fx.points, trails.mesh); return H.W.scene; };
/** Moves them all on. */
export const go = (H, ks, t, dt) => { for (const k of ks) drive(H, k, t, dt); fx.update(dt); };

/** One of them by the start, looking at us. turn: from which side; near: how far off the camera ends up. */
export const portrait = (id, a, b, H_, look, act, turn, feel, blinks, post, near = 1.9) => ({ id, a, b, set() {
  const H = H_(), k = kart(look), S = cast(H, k); k.ride = () => ({ s: 30, d: 1.4, go: 0 }); k.puff = 9; Object.assign(k, { feel, blinks, act }); let e = null;
  return (t, dt) => { go(H, [k], t, dt); const h = headOf(k); e = e ? e.lerp(h, .06) : h; const u = ease(t / (b - a)), r = lerp(near + .35, near, u), y = k.yaw + turn, side = V(Math.cos(k.yaw), 0, -Math.sin(k.yaw)).multiplyScalar(-Math.sign(turn) * .16);
    shoot(e.clone().add(V(Math.sin(y) * r, .02, Math.cos(y) * r)), e.clone().add(side).add(V(0, -.13, 0)), 27, { shake: .25, t, tall: { to: e.clone().add(V(0, -.18, 0)), fov: 36 } }); return { scene: S, focus: k.m.group.position, post: turn < 0 ? { ...post, exposure: post.exposure * 1.28 } : post }; };  // from that side the sun is behind them
} });

/** People by the path who jump and shout: a row from s on, d to the side. */
export function fans(H, s, d, n, cold, beat, every = 1.1) {
  const list = Array.from({ length: n }, (_, i) => { const girl = i % 2, c = [['#c8102e', '#ece6d8'], ['#2b5c9e', '#ece6d8'], ['#e2b33a', '#2c4a7a'], ['#3f7d52', '#ece6d8'], ['#7d4a86', '#e9d8a6']][i % 5];
    const f = kid({ ...FRIENDS[i % 4], driver: ['toms', 'liga', 'edgars', 'dace', 'maris', 'inga'][i % 6], girl: !!girl, seed: 70 + i, a: c[0], b: c[1], lite: false, socks: 'none', ribbon: 'none', ...(cold ? { winter: true, scarf: 'yes', shoes: 'keds', knit: ['zigzag', 'star'][i % 2], top: ['puffer', 'coat', 'sheep', 'nordic', 'puffer', 'nordic'][i % 6], hat: ['knit', 'knit', 'ushanka'][i % 3], boots: girl ? 'felt' : 'moon' } : girl ? { top: 'dress', shoes: 'sandals', hat: 'none', ribbon: 'bows' } : { top: ['tee', 'knit'][(i >> 1) % 2], hat: ['cap', 'none'][(i >> 1) % 2] }) }, 'rider-fan');
    f.p = H.at(s + i * every, d + Math.sign(d) * (i % 2) * .5); f.s = s + i * every; f.i = i; f.feel = t => between(FEEL.joy, FEEL.shout, .5 + .5 * Math.sin(t * 3.9 + i * 2)); return f; });
  return Object.assign(list, { go(t) { for (const f of list) { const J = leap((t + 5 * beat + f.i * .37) % (beat * 2)), w = J.swing; stride(f, t, { x: f.p.x, y: H.floor(f.p.x, f.p.z, f.s), z: f.p.z, yaw: H.yaw(f.s) - Math.sign(d) * (Math.PI / 2 + .45), jump: J, lean: .4 * J.bend, hips: .3 * J.bend, handL: V(.3, .48 + .16 * w, .12), handR: V(-.3, .48 + .16 * w, .14), nod: -.06 }); } } });
}
export const glow = (g, x, y, z, k, c = '#ffd9a8') => { const l = new THREE.PointLight(c, k, 7, 1.7); l.position.set(x, y, z); add(g.scene, l); return l; };
export { on };

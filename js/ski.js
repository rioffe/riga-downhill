// Wooden cross-country skis, the kind every school lent out: glued birch, varnished, the tips painted; a toe iron with a strap, a cable or three pins; bamboo
// poles with leather baskets. Same interface as the kart in kart.js. The rider strides, poles with both arms, or crouches and lets them run, whichever the speed asks for.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kartStats, clamp, lerp } from './sim.js';
import { canvasTex, tex } from './assets.js';
import { materials, mesh, rbox, makeKid, contactShadow, SEAT } from './kart.js';
import { hasDriver, buildOf } from './driver.js';
import { star } from './hats.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), smooth = (x, a = 0, b = 1) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const cache = {}, once = (k, f) => cache[k] ||= f(), merge = l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g));
const LONG = { short: 1.62, medium: 1.80, long: 1.98 }, WIDE = .031, TIP = .56; // the ski, half its width at the foot, and how much of it is in front of the toes
const TOP = .026; // how high the foot stands on it

/** One ski, the toes at z = 0. uv: across, and along from tail to tip; the sides and the base take the wood's end of the picture. */
const skiGeometry = L => once('ski' + L, () => {
  const n = 72, pos = [], uv = [], idx = [], z0 = -L * (1 - TIP), z1 = L * TIP, ring = [[-1, 0], [-1, .75], [-.86, 1], [0, 1.06], [.86, 1], [1, .75], [1, 0], [.2, -.0], [0, .28], [-.2, -.0], [-1, 0]];
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = lerp(z0, z1, t), end = (z1 - z) / .30, tail = (z - z0) / .1, w = WIDE * (1 + .16 * ((t - .5) * 2) ** 2) * (end < 1 ? Math.sqrt(Math.max(.0006, 1 - (1 - Math.max(end, 0)) ** 2.4)) : 1) * (tail < 1 ? lerp(.8, 1, smooth(tail)) : 1), thick = lerp(.0065, .021, Math.exp(-(((z + .06) / (L * .27)) ** 2))); // thick under the foot, thin at the ends
    const lift = end < 1.15 ? .125 * (1 - Math.min(1, Math.max(0, end / 1.15))) ** 1.9 : 0, camber = .004 * Math.exp(-((z / .3) ** 2)); for (const [x, y] of ring) { pos.push(x * w, lift + camber + y * thick, z); uv.push(.5 - x * .48, y > .7 ? t : .02 + t * .04); }
  }
  const m = ring.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
});
/** The top of a ski: varnished birch, the front painted, lines, a star and the number behind it. The bottom of the picture is the tail. */
const topTexture = c => canvasTex(128, 2048, (g, w, h) => {
  g.fillStyle = '#c99455'; g.fillRect(0, 0, w, h); for (let i = 0; i < 240; i++) { g.fillStyle = Math.random() < .6 ? `rgba(110,62,22,${.05 + Math.random() * .13})` : `rgba(255,226,170,${.05 + Math.random() * .12})`; g.fillRect(Math.random() * w, Math.random() * h, .6 + Math.random() * 2, 150 + Math.random() * 900); }
  const line = (x, W, c, y0 = 0, y1 = h) => { g.fillStyle = c; g.fillRect(x, y0, W, y1 - y0); }; line(30, 3, '#5a3214', 0, h); line(w - 33, 3, '#5a3214', 0, h); // strips of darker wood glued in
  const paint = h * .36; g.fillStyle = c.a; g.fillRect(0, 0, w, paint); g.fillStyle = c.b; const y = paint;
  if (c.stripe === 'center') line(w / 2 - 14, 28, c.b, 0, y); if (c.stripe === 'twin') { line(22, 14, c.b, 0, y); line(w - 36, 14, c.b, 0, y); } if (c.stripe === 'split') line(w / 2, w / 2, c.b, 0, y); if (c.stripe === 'chevron') for (let k = 0; k < 4; k++) { const Y = 180 + k * 130; g.beginPath(); g.moveTo(0, Y + 60); g.lineTo(w / 2, Y); g.lineTo(w, Y + 60); g.lineTo(w, Y + 104); g.lineTo(w / 2, Y + 44); g.lineTo(0, Y + 104); g.fill(); }
  g.fillStyle = c.b; g.fillRect(0, y - 8, w, 16); g.fillRect(0, y + 22, w, 6); g.fillStyle = c.a; g.fillRect(0, y + 36, w, 6);
  g.fillStyle = '#f3eee0'; g.fillRect(12, y - 250, w - 24, 190); g.fillStyle = '#7a1c1c'; const s = 6; for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) if (star(a, b)) g.fillRect(w / 2 + a * s - s / 2, y - 198 + b * s - s / 2, s, s); g.fillStyle = '#161616'; g.font = '900 62px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.num, w / 2, y - 98);
  g.fillStyle = c.a; g.fillRect(0, h - 90, w, 30); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '240,215,170' : '60,35,15'},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 2 + Math.random() * 40); }
});
/** What holds the boot: an iron under the toes with two ears, and a strap, a cable round the heel or a clamp over them. Two lots: steel, leather. */
const binding = kind => once('bind' + kind, () => {
  const steel = [rbox(.066, .003, .11, .001).clone().translate(0, .0015, .02)], hide = [], ear = s => new THREE.BoxGeometry(.003, .032, .055).rotateY(s * .28).translate(s * .056, .017, .028); steel.push(ear(1), ear(-1));
  const loop = (r, y, z, w, tilt, open = Math.PI) => { const g = new THREE.TorusGeometry(r, .0045, 6, 26, open).scale(1, y / r, w); g.rotateX(tilt); g.translate(0, .006, z); return g; };
  if (kind === 'light') { hide.push(loop(.061, .088, .03, 3.6, 0)); hide.push(new THREE.TorusGeometry(.055, .004, 6, 30, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI).scale(1, 2.2, 4.7).translate(0, .042, .02)); } // over the toes, and round behind the heel
  if (kind === 'sandbag') { hide.push(loop(.06, .084, .034, 3, 0)); steel.push(new THREE.TorusGeometry(.056, .0035, 6, 34, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI).scale(1, 1, 4.5).translate(0, .026, .02), rbox(.02, .008, .06, .002).clone().translate(0, .008, .12)); }
  if (kind === 'brick') { steel.push(rbox(.118, .008, .024, .002).clone().translate(0, .075, .052), ...[-1, 1].map(s => new THREE.TorusGeometry(.02, .003, 6, 16, Math.PI).scale(1, 3.1, 1).rotateY(Math.PI / 2).translate(s * .057, .014, .052)), rbox(.022, .006, .06, .002).clone().translate(0, .078, .085)); }
  return [merge(steel), hide.length ? merge(hide) : null];
});
/** A bamboo pole `len` long, hanging down from the middle of the fist: [cane, leather, steel]. */
const pole = len => once('pole' + len.toFixed(2), () => {
  const pts = [], n = 9; for (let i = 0; i <= n; i++) { const y = lerp(.05, -len + .03, i / n), r = lerp(.0088, .0068, i / n); if (i) pts.push([r, y + .014], [r * 1.18, y + .004], [r * 1.18, y], [r * .93, y - .006]); else pts.push([r, y]); }
  const cane = new THREE.LatheGeometry(pts.reverse().map(([r, y]) => new THREE.Vector2(r, y)), 12), y = -len + .1;
  const strap = new THREE.TorusGeometry(.045, .0035, 5, 22).scale(.55, 1.25, 1.6).rotateY(Math.PI / 2).translate(0, .02, -.022), hide = [new THREE.CylinderGeometry(.0145, .0125, .13, 14).translate(0, .005, 0), new THREE.SphereGeometry(.0155, 14, 8).scale(1, .7, 1).translate(0, .07, 0), strap];
  for (const a of [0, Math.PI / 2]) hide.push(new THREE.BoxGeometry(.11, .003, .011).rotateY(a).translate(0, y, 0)); hide.push(new THREE.CylinderGeometry(.013, .013, .022, 12).translate(0, y, 0));
  return [cane, merge(hide), merge([new THREE.CylinderGeometry(.0085, .0065, .04, 10).translate(0, -len + .04, 0), new THREE.CylinderGeometry(.0045, .0008, .03, 8).translate(0, -len + .015, 0)]), new THREE.TorusGeometry(.056, .0052, 8, 34).rotateX(Math.PI / 2).translate(0, y, 0)];
});
let M; const mats = () => M ||= { cane: new THREE.MeshPhysicalMaterial({ color: '#d9b36a', roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }), hide: new THREE.MeshStandardMaterial({ color: '#4a2c19', roughness: .75, side: THREE.DoubleSide }), willow: new THREE.MeshStandardMaterial({ color: '#8d6034', roughness: .8 }) };

/** c: as for makeKart. */
export function makeSkis(c) {
  const m = mats(), old = materials(), st = kartStats(c), L = LONG[c.wb], group = new THREE.Group(), body = new THREE.Group(), own = [], mine = x => (own.push(x), x); group.add(body);
  const lacquer = mine(new THREE.MeshPhysicalMaterial({ map: topTexture(c), roughness: .36, clearcoat: .7, clearcoatRoughness: .2, side: THREE.DoubleSide })), [steel, hide] = binding(c.bl);
  const skis = [1, -1].map(() => { const g = new THREE.Group(); body.add(g); mesh(skiGeometry(L), lacquer, 0, 0, 0, g); mesh(steel, old.steel, 0, TOP - .004, -.01, g); if (hide) mesh(hide, m.hide, 0, TOP - .004, -.01, g); return g; });
  const shadow = contactShadow(L, .34); shadow.material = once('shade', () => { const q = shadow.material.clone(); q.opacity = .45; return q; }); group.add(shadow);
  const look = { ...c, sled: false, stands: true }, sits = hasDriver(look), size = buildOf(look).size, kid = makeKid(look), kp = kid.group.position; body.add(kid.group);
  const len = 1.27 * size, poles = [0, 1].map(() => { const g = new THREE.Group(); body.add(g); const [cane, h, s, ring] = pole(len); mesh(cane, m.cane, 0, 0, 0, g); mesh(h, m.hide, 0, 0, 0, g); mesh(s, old.steel, 0, 0, 0, g); mesh(ring, m.willow, 0, 0, 0, g); return g; });
  const thick = c.boots === 'moon' ? .012 : .006, SOLE = SEAT.ankle * size + thick, BALL = .125 * size, SPLAY = .143, MID = -.022; // the ankle over the sole, the toes in front of the ankle, and how far the model's boots point outwards by themselves and stand off the middle
  const hand = [V(), V()], foot = [V(), V()], toe = [V(), V()], sole = [V(), V()], tipAt = [V(), V()], fists = [V(), V()], v = V(), w = V(), heels = [V(), V()], dig = [0, 0], tips = [0, 0];
  const POSE = { handL: hand[0], handR: hand[1], footL: foot[0], footR: foot[1], toeL: toe[0], toeR: toe[1], ropeL: V(0, -1, 0), ropeR: V(0, -1, 0), gripL: V(), gripR: V(), axL: V(), axR: V(), toe: V(0, 0, 1), kneeUp: 0, kneeFwd: 1, kneeOut: .08 }; if (sits) { POSE.soleL = sole[0]; POSE.soleR = sole[1]; }
  const wheels = [-1, 1].flatMap(s => [-.5, .5].map(z => { const o = new THREE.Object3D(); o.position.set(s * .1, st.wheelR, z * 1.1); group.add(o); return o; }));
  const mix = { stride: 0, both: 0, tuck: 0, plough: 0 }; let lean = 0, at = 0;
  /** Where a fist is, from the hips, u of the way round one swing of the arm (0 in front, planting; .5 behind, letting go), and how high the pole's tip is then. */
  const swing = (u, far) => { const push = u < .5, q = push ? u * 2 : (u - .5) * 2, e = q * q * (3 - 2 * q); return push ? { z: lerp(.40, -.30 * far, e), y: lerp(.33, -.05, e) - .05 * Math.sin(q * Math.PI), tip: 0 } : { z: lerp(-.30 * far, .40, e), y: lerp(-.05, .33, e) - .16 * Math.sin(q * Math.PI), tip: .17 * Math.sin(q * Math.PI) }; };
  /** A pole reaches from the fist to the snow, however far behind that is; standing still it is set down to the side as well, but never deeper than the ground. */
  const reach = (i, s, rest, plough) => { const drop = clamp(fists[i].y + kp.y - tips[i], .05, len * .985), away = Math.sqrt(len * len - drop * drop), x = Math.min(away * .9, .05 + .06 * plough + .5 * away * rest); tipAt[i].set(s * x, -drop, -Math.sqrt(away * away - x * x)); };
  /** As for a kart; o also has turnover: where the rider is in the stride, half a turn to each push-off; effort: how hard */
  function update(del, spin, o = {}) {
    const dt = o.dt || 0, t = o.t || 0, sp = o.speed || 0, a = o.turnover ?? (at += dt * 2.6), k = dt ? 1 - Math.exp(-dt * 5) : 1, go = o.effort || 0, brake = o.brake && sp > .3 ? 1 : 0;
    const fast = smooth(sp, 6.3, 7.6), run = go * (1 - brake) * (o.speed == null ? 0 : 1), aim = { stride: run * (1 - fast), both: run * fast, plough: brake, tuck: (1 - run) * (1 - brake) * smooth(sp, 4.5, 7.5) }; for (const n in mix) mix[n] += (aim[n] - mix[n]) * k;
    lean += (clamp(Math.atan(sp * sp * Math.tan(del) * st.turn / st.L / 9.81), -.5, .5) - lean) * k; body.rotation.z = lean * .75;
    const { stride, both, tuck, plough } = mix, rest = Math.max(0, 1 - stride - both - tuck - plough), beat = Math.sin(a), pump = .5 - .5 * Math.cos(a * 2), step = .30 * size * stride;
    const crouch = .035 + .05 * stride * (1 - Math.abs(beat)) + .07 * both * pump + .24 * tuck + .12 * plough + Math.abs(lean) * .06, hip = .79 * 1 - .035 + TOP + (sits ? .02 : 0) - crouch; kp.set(0, hip + .012 * stride * Math.abs(beat), -.10 * size - .05 * stride - .1 * both * pump - .06 * tuck); // hips behind the toes
    for (const [i, s] of [[0, 1], [1, -1]]) {
      const f = s * beat, z = step * f + .07 * lean * s, wide = .095 + .05 * plough + .02 * tuck + .03 * rest * (1 - smooth(sp, .1, 1.2)), back = clamp(-f, 0, 1) * stride, heel = back * .62 + both * pump * .08, up = smooth(back, .55, 1) * .05, K = skis[i], stand = rest * (1 - smooth(sp, .1, 1.2)), yaw = s * (.1 * stand - .2 * plough); // the ski of the leg behind is lifted at the tail as it leaves the snow
      K.position.set(s * wide, up * .6, z); K.rotation.set(up * 1.5, yaw, s * plough * .12, 'YXZ'); K.updateMatrix(); heels[i].set(s * (wide + .12), .03, z - L * .4); dig[i] = plough;
      const ch = Math.cos(heel), sh = Math.sin(heel); toe[i].set(-s * Math.sin(SPLAY) * ch, -sh, Math.cos(SPLAY) * ch).applyQuaternion(K.quaternion); sole[i].set(0, -ch, -sh).applyQuaternion(K.quaternion); // the boot is held by the binding: it points where the ski points, and only its heel lifts
      v.set(s * MID * size, TOP, 0).applyMatrix4(K.matrix).sub(kp); if (sits) foot[i].copy(v).addScaledVector(toe[i], -BALL).addScaledVector(sole[i], -SOLE); else foot[i].copy(v).add(w.set(0, .02 + Math.sin(heel + K.rotation.x) * .1, -.08));
      const u = ((a / TAU + (i ? .5 : 0) + .25) % 1 + 1) % 1, A = swing(u, 1), B = swing((a / Math.PI % 1 + 1) % 1, 1.05), idle = Math.sin(t * 1.7 + i) * .008; // an arm goes with the other leg; both together twice as often
      hand[i].set(s * (.235 + .03 * both + .05 * rest - .06 * tuck + .06 * plough), stride * A.y + both * B.y + tuck * .16 + plough * .12 + rest * (.2 + idle), stride * A.z + both * B.z + tuck * .36 + plough * .3 + rest * .26).multiplyScalar(size); hand[i].y += both * pump * -.08;
      tips[i] = stride * A.tip + both * B.tip * 1.2 + tuck * .62 + plough * .2; fists[i].copy(dt ? POSE[i ? 'gripR' : 'gripL'] : hand[i]); reach(i, s, rest, plough); (i ? POSE.ropeR : POSE.ropeL).copy(tipAt[i]).normalize();
    }
    POSE.pitch = (.30 * stride + both * lerp(.22, .92, pump) + .92 * tuck + .34 * plough + .12 * rest) + Math.sin(t * 1.6) * .006; POSE.hips = POSE.pitch * .55; POSE.twist = -beat * .16 * stride - del * .2; POSE.lean = -lean * .3 + beat * .03 * stride; POSE.look = -del * .7; POSE.headPitch = -POSE.pitch * .78; POSE.kneeOut = .08 + plough * -.05;
    kid.pose(POSE); [POSE.gripL, POSE.gripR].forEach((g, i) => { const p = poles[i]; fists[i].copy(sits ? g : hand[i]); reach(i, i ? -1 : 1, rest, plough); p.position.copy(fists[i]).add(kp); p.quaternion.setFromUnitVectors(UP, v.copy(tipAt[i]).normalize().negate()); });
    if (kid.wind) kid.wind.value = .06 + .94 * Math.min(1, sp / 9);
  }
  update(0, 0); update(0, 0);
  return { group, grab: { hands: [.1, -.1].map(x => V(x, .8, -.25)), end: -.6 }, wheels, update, kid, dig, heels, half: .1, tall: true, dispose() { kid.dispose(); for (const x of own) { x.map?.dispose(); x.dispose(); } } };
}
const TAU = Math.PI * 2;

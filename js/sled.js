// The winter sled: bent steel runners, painted slats, a low backrest and a rope to hold on to. Same interface as the kart in kart.js.
// Nothing on it turns. The rider leans, and digs a heel into the snow on the side they want to go.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kartStats, clamp, lerp } from './sim.js';
import { tex, canvasTex } from './assets.js';
import { materials, mesh, rbox, cyl, makeKid, SEAT, deckTexture, plateTexture, backGeometry, sackGeometry, ropeGeometry, layRope, pennant, contactShadow } from './kart.js';
import { hasDriver, buildOf } from './driver.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SEAT_Y = .235, HALF = .185, BAR = .0115; // top of the slats, middle of the sled to a runner, radius of the tube
const cache = {}, once = (k, f) => cache[k] ||= f();
const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal');
const tube = (pts, r = BAR, n = 24, sides = 12) => new THREE.TubeGeometry(curve(pts), n, r, sides);

/** Runners, uprights and crossbars: `paint` is enamelled tube, `steel` the bright strip that runs on the snow. */
const frame = L => once('frame' + L, () => {
  const f = L / 2, paint = [], steel = [];
  for (const s of [-1, 1]) {
    const x = s * HALF;
    paint.push(tube([[x, .058, -f - .075], [x, .026, -f - .035], [x, .0205, -f + .04], [x, .0205, 0], [x, .0205, f - .14], [x, .03, f - .02], [x, .085, f + .085], [x, .19, f + .135], [x, .3, f + .115], [x, .362, f + .058]], BAR, 72));
    paint.push(new THREE.SphereGeometry(BAR * 1.02, 12, 8).translate(x, .058, -f - .075));
    paint.push(tube([[x, SEAT_Y - .035, -f - .02], [x, SEAT_Y - .035, 0], [x, SEAT_Y - .035, f - .02], [x, SEAT_Y - .02, f + .07], [x, SEAT_Y + .005, f + .127]], BAR * .9, 32));
    for (const z of [-f + .07, .02, f - .13]) { paint.push(tube([[x, .02, z - .035], [x, .1, z - .012], [x, SEAT_Y - .035, z]], BAR * .8, 12, 10), tube([[x, .02, z + .035], [x, .1, z + .012], [x, SEAT_Y - .035, z]], BAR * .8, 12, 10)); }
    steel.push(tube([[x, .05, -f - .07], [x, .012, -f - .03], [x, .0075, -f + .04], [x, .0075, 0], [x, .0075, f - .14], [x, .017, f - .012], [x, .072, f + .1], [x, .16, f + .147]], .0072, 60, 8));
  }
  for (const z of [-f + .07, .02, f - .13]) paint.push(new THREE.CylinderGeometry(BAR * .9, BAR * .9, HALF * 2, 12).rotateZ(Math.PI / 2).translate(0, SEAT_Y - .035, z));
  paint.push(new THREE.CylinderGeometry(BAR, BAR, HALF * 2, 14).rotateZ(Math.PI / 2).translate(0, .362, f + .058)); // the bar the soles press against, and the rope is tied to
  for (const s of [-1, 1]) paint.push(new THREE.SphereGeometry(BAR, 12, 10).translate(s * HALF, .362, f + .058));
  return [mergeGeometries(paint), mergeGeometries(steel)];
});
/** Five slats along the seat. Together they carry one painting, as the deck of a kart does. */
const slats = L => once('slats' + L, () => {
  const n = 5, w = .071, len = L + .06, all = []; for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * .0795, l = len - (i % 4 ? 0 : .03), g = rbox(w, .017, Math.round(l * 100) / 100, .005).clone(), p = g.attributes.position, uv = g.attributes.uv; g.translate(x, SEAT_Y - .0085, .0);
    for (let k = 0; k < p.count; k++) uv.setXY(k, .5 - p.getX(k) / .4, .5 - p.getZ(k) / len); all.push(g);
  } return mergeGeometries(all);
});
const screws = L => once('screws' + L, () => mergeGeometries([-L / 2 + .07, .02, L / 2 - .13].flatMap(z => [0, 1, 2, 3, 4].map(i => new THREE.SphereGeometry(.0062, 10, 6).scale(1, .4, 1).translate((i - 2) * .0795, SEAT_Y + .0005, z)))));

/** c: as for makeKart. */
export function makeSled(c) {
  const m = materials(), st = kartStats(c), L = st.L, group = new THREE.Group(), body = new THREE.Group(), own = [], mine = x => (own.push(x), x); group.add(body);
  const lacquer = (map, o = {}) => mine(new THREE.MeshPhysicalMaterial({ map, normalMap: tex.plywood.nor, normalScale: new THREE.Vector2(.45, .45), roughness: .45, clearcoat: .55, clearcoatRoughness: .25, ...o }));
  const frontZ = L / 2, [tubes, strip] = frame(L), enamel = lacquer(null, { color: c.b, normalMap: null, roughness: .35, metalness: .1 });
  const wood = lacquer(deckTexture(c)); mesh(slats(L), wood, 0, 0, 0, body); mesh(screws(L), m.steel, 0, 0, 0, body); mesh(tubes, enamel, 0, 0, 0, body);
  // what the runners are: bare iron bites, tube is neither here nor there, candle wax shines
  mesh(strip, c.br === 'small' ? m.iron : m.steel, 0, 0, 0, body);
  const sits = hasDriver(c), fit = buildOf(c), thick = fit.size * (1 + (fit.girth - 1) * .8), restZ = frontZ + .055, seatZ = Math.max(-frontZ + .1, restZ - .07 - (sits ? SEAT.reach * fit.size : .74)), backZ = seatZ - .185;
  // the backrest: a bent tube with a painted plate, and the number on it
  const rest = new THREE.Group(); rest.position.set(0, SEAT_Y, backZ); rest.rotation.x = -.2; body.add(rest);
  mesh(once('hoop', () => tube([[-HALF, -.05, .012], [-HALF, .08, .012], [-HALF, .2, .012], [-HALF + .035, .275, .012], [-.07, .295, .012], [.07, .295, .012], [HALF - .035, .275, .012], [HALF, .2, .012], [HALF, .08, .012], [HALF, -.05, .012]], BAR * .9, 64)), enamel, 0, 0, 0, rest);
  mesh(backGeometry(), [lacquer(plateTexture(c)), m.plyEdge], 0, .135, -.004, rest).scale.set(.76, .72, 1);
  // tied up under the seat, where it keeps the sled down
  if (c.bl === 'sandbag') { mesh(sackGeometry(), m.hessian, 0, .118, seatZ - .02, body).scale.set(.92, .9, 1.1); for (const x of [-.07, .07]) mesh(once('tie', () => new THREE.TorusGeometry(.083, .006, 6, 28).rotateY(Math.PI / 2).scale(1, 1.05, 1.12)), m.rope, x, .125, seatZ - .02, body); }
  if (c.bl === 'brick') { mesh(rbox(.36, .014, .28, .004), m.beam, 0, .075, seatZ, body); for (const [x, y, ry] of [[-.088, 0, .04], [.088, 0, -.05], [-.08, 1, -.06], [.085, 1, .08]]) mesh(rbox(.16, .062, .1, .006), m.brick, x, .114 + y * .064, seatZ, body).rotation.y = ry; for (const x of [-.1, .1]) mesh(cyl(.004, .004, .17, 6), m.rope, x, .15, seatZ + .1, body); }
  const flag = pennant(c, mine, own); flag.group.position.set(-HALF, SEAT_Y - .03, backZ - .03); body.add(flag.group);
  group.add(contactShadow(L + .35, .8));

  const kid = makeKid(c); kid.group.position.set(0, SEAT_Y + (sits ? (.098 + SEAT.y) * thick + .012 : .11), seatZ + (sits ? (.165 + SEAT.z) * thick - .165 : 0)); body.add(kid.group);
  const ropes = [0, 1].map(() => mesh(ropeGeometry(), m.rope, 0, 0, 0, body)); for (const q of ropes) { q.name = 'rope'; q.frustumCulled = false; own.push(q.geometry); }
  const tips = [1, -1].map(s => V(s * (HALF - .012), .362, frontZ + .058)); for (const e of tips) for (const d of [-.007, .007]) mesh(once('lash', () => new THREE.TorusGeometry(.0165, .0062, 6, 18).rotateY(Math.PI / 2)), m.rope, e.x + d, e.y, e.z, body);
  // `settle` stands the sled on these, as it stands a kart on its wheels
  const wheels = [-1, 1].flatMap(s => [-frontZ + .02, 0, frontZ - .13].map(z => { const o = new THREE.Object3D(); o.position.set(s * HALF, st.wheelR, z); group.add(o); return o; }));

  const kp = kid.group.position, hy = kp.y, hand = [V(), V()], foot = [V(), V()], toe = [V(), V()], sole = [V(), V()], tail = V(), w = V(), heels = [V(), V()], dig = [0, 0], digs = [false, false]; let slope = .8;
  const P = { handL: hand[0], handR: hand[1], footL: foot[0], footR: foot[1], toeL: toe[0], toeR: toe[1], ropeL: V(), ropeR: V(), gripL: V(), gripR: V(), axL: V(), axR: V(), toe: V(0, 1, .6) }; if (sits) { P.soleL = sole[0]; P.soleR = sole[1]; }
  const HEEL = .15; let lean = 0, tuck = 0; for (const n of ['hipL', 'hipR', 'kneeL', 'kneeR']) P[n] = V();
  /** Puts leg i where it is when q of the way out: up and back from the bar, out under the rope, and down until the heel cuts the snow. */
  const placeLeg = (i, q, slope, shake) => {
    const s = i ? -1 : 1, a = lerp(SEAT.sole, slope, smooth(q, .2, 1)), ca = Math.cos(a), sa = Math.sin(a), back = smooth(q, .16, .44), out = smooth(q, .4, .88), down = smooth(q, .6, 1), up = SEAT.heel * fit.size, off = (SEAT.ankle + .006) * fit.size, y0 = SEAT_Y + .012 + ca * up + sa * off, z0 = restZ - .115 * Math.tan(SEAT.sole) + sa * up - ca * off, y1 = -.012 + ca * up + sa * off;
    foot[i].set(s * lerp(.088, .37, out), lerp(y0, y1 + shake, down) - hy + Math.sin(smooth(q, .15, .9) * Math.PI) * .05, lerp(z0, frontZ - HEEL, back) - .075 * Math.sin(smooth(q, .1, .85) * Math.PI) - kp.z); if (!sits) foot[i].z += .05;
    toe[i].set(s * .25 * out, ca, sa).normalize(); sole[i].set(0, -sa, ca); P[i ? 'kneeOutR' : 'kneeOutL'] = lerp(.1, .34, smooth(q, .3, .9));
  };
  // the legs as the rope feels them: thigh, shin and foot, each with a thickness at both ends
  const limb = [0, 1].map(() => [V(), V(), V(), V()]), GIRTH = [.102, .094, .084, .062].map(r => r * thick), near = V(), step = V();
  const feel = i => { const [h, n, f, t] = limb[i]; h.copy(P[i ? 'hipR' : 'hipL']); n.copy(P[i ? 'kneeR' : 'kneeL']); f.copy(foot[i]); t.copy(foot[i]).addScaledVector(toe[i], .155 * fit.size).addScaledVector(sole[i], .03); };
  /** How high the left fist has to be, from the hips, for a straight rope to pass over the left leg as it is now. */
  const over = (x, z) => { const T = near.copy(tips[0]).sub(kp), dx = x - T.x, dz = z - T.z, l = dx * dx + dz * dz; let y = -9; for (let b = 0; b < 3; b++) for (let u = 0; u <= 1; u += .1) { const p = step.lerpVectors(limb[0][b], limb[0][b + 1], u), r = lerp(GIRTH[b], GIRTH[b + 1], u) + .008, t = ((p.x - T.x) * dx + (p.z - T.z) * dz) / l, off = Math.hypot(p.x - T.x - dx * t, p.z - T.z - dz * t); if (off < r && t > .12 && t < 1) y = Math.max(y, T.y + (p.y + Math.sqrt(r * r - off * off) - T.y) / t); } return y; };
  const HX = .205, HY = .25, HZ = .25; let high = HY + .2, rests = HY + .12;
  if (kid.legs) { P.hips = SEAT.back; const need = q => { placeLeg(0, q, .8, 0); placeLeg(1, 0, .8, 0); kid.legs(P); feel(0); return over(HX, HZ); }; high = HY; for (let q = .3; q <= 1; q += .05) high = Math.max(high, need(q)); high = Math.min(high + .015, HY + .34); rests = clamp(need(1) + .005, HY, high); }
  const fist = q => lerp(lerp(HY, high, smooth(q, 0, .34)), rests, smooth(q, .84, 1)); // up before the leg goes, down on it once it's out
  /** The height of the lap at p: the thighs, and between them a little lower, for a rope doesn't drop into the gap. */
  const lap = p => { const z = p.z - kp.z, x = p.x - kp.x; let top = [-9, -9], at = [0, 0]; for (let i = 0; i < 2; i++) { const [h, n] = limb[i], u = clamp((z - h.z) / Math.max(.05, n.z - h.z), 0, 1); at[i] = lerp(h.x, n.x, u); top[i] = lerp(h.y, n.y, u) + lerp(GIRTH[0], GIRTH[1], u) + .006; }
    const t = clamp((x - at[1]) / Math.max(.05, at[0] - at[1]), 0, 1), gap = Math.max(0, at[0] - at[1] - .2), side = Math.max(0, x - at[0], at[1] - x); return kp.y + lerp(top[1], top[0], t) - Math.sin(t * Math.PI) * (.012 + gap * .9) - (side > .09 ? 9 : .09 - Math.sqrt(.0081 - side * side)); };
  /** Moves the rope out of the legs, and draws it smooth again. */
  const clear = kid.legs && ((R, a, b) => { for (let n = 0; n < 7; n++) { let hit = 0;
    for (let k = a + 1; k <= b; k++) for (let i = 0; i < 2; i++) for (let g = 0; g < 3; g++) { const A = limb[i][g], B = limb[i][g + 1]; step.subVectors(B, A); near.copy(R[k]).sub(kp).sub(A); const u = clamp(near.dot(step) / step.lengthSq(), 0, 1), r = lerp(GIRTH[g], GIRTH[g + 1], u) + .006; near.addScaledVector(step, -u); const l = near.length(); if (l < r) { hit = 1; if (dig[i] > .3 || a > 0 || Math.abs(near.x) < .5 * r) { near.y = Math.max(near.y, .5 * r); near.x *= .4; } near.normalize(); R[k].addScaledVector(near, r - l); } }
    if (a > 0) for (let k = a + 1; k <= b; k++) { const y = lap(R[k]); if (y > R[k].y + .001) { R[k].y = y; hit = 1; } }
    if (!hit) break; if (n < 6) for (let k = a + 1; k < b; k++) { near.addVectors(R[k - 1], R[k + 1]).multiplyScalar(.5); R[k].lerp(near, .4); } } if (a > 0) { R[b - 1].y = lerp(R[b - 1].y, R[b].y, .7); R[b - 2].y = lerp(R[b - 2].y, R[b].y, .3); } });
  /** del: which way the sled is turned, right is positive; o: as for a kart, and steer: how hard the rider tries, -1 to 1 (told by del if left out) */
  function update(del, spin, o = {}) {
    const dt = o.dt || 0, t = o.t || 0, sp = Math.min(1, (o.speed || 0) / 14), k = 1 - Math.exp(-dt * 8), shake = Math.sin(t * 37) * .004 * sp;
    const steer = clamp(o.steer ?? del * 4.5, -1, 1), hard = Math.sign(steer) * Math.sqrt(Math.abs(steer)); lean += (hard - lean) * k; tuck += ((o.brake ? 0 : sp) - tuck) * (1 - Math.exp(-dt * 3));
    P.lean = lean * .42 + Math.sin(t * 2.1) * .012 * sp; P.twist = -lean * .1; P.look = -lean * .28; P.hips = SEAT.back; P.pitch = SEAT.back + tuck * .2; P.headPitch = -P.pitch + .02;
    body.rotation.z = lean * .05; body.position.y = Math.abs(Math.sin(body.rotation.z)) * HALF;
    for (const [i, s] of [[0, 1], [1, -1]]) {
      digs[i] = o.brake || -s * hard > (digs[i] ? .34 : .5); dig[i] = clamp(dig[i] + (digs[i] ? 1 : -1) * dt * 2.7, 0, 1); slope += ((o.brake ? 1 : .8) - slope) * k * .5; placeLeg(i, dig[i], slope, shake); heels[i].set(s * .37, .02, frontZ - HEEL + .04);
    }
    // both hands on the rope, in front of the chest; they go with the shoulders
    const roll = P.lean, hx = HX, hz = HZ + tuck * .02; for (const [i, s] of [[0, 1], [1, -1]]) { const hh = fist(dig[i]); hand[i].set(s * hx - Math.sin(roll) * hh * .3, hh * Math.cos(roll) + Math.sin(roll) * s * hx * .8 + shake * s, hz); }
    P.ropeL.copy(tips[0]).sub(kp).sub(hand[0]).normalize(); P.ropeR.copy(tips[1]).sub(kp).sub(hand[1]).normalize(); kid.pose(P);
    if (!sits) { P.gripL.copy(hand[0]); P.gripR.copy(hand[1]); }
    tail.copy(P.gripL).add(P.gripR).multiplyScalar(.5).add(kp); tail.y -= .09 + Math.sin(t * 6.1) * .006; tail.z += .015 + Math.sin(t * 4.3) * .01 * sp; // the loop hangs between the fists
    if (clear) { kid.legs(P); feel(0); feel(1); tail.y = Math.max(tail.y, lap(tail)); }
    [['gripL', 'axL'], ['gripR', 'axR']].forEach(([g, ax], i) => { w.copy(P[g]).add(kp); layRope(ropes[i], tips[i], w, P[ax], .012 + .03 * (1 - sp) + Math.sin(t * 23 + i) * .004 * sp, tail, clear); });
    flag.update(sp, t, lean); if (kid.wind) kid.wind.value = .06 + .94 * Math.min(1, sp * 1.5);
  }
  update(0, 0);
  rest.updateMatrix(); const grab = { hands: [.12, -.12].map(x => V(x, .29, -.02).applyMatrix4(rest.matrix)), end: -frontZ - .08 };
  return { group, grab, wheels, update, dig, heels, half: HALF, kid, dispose() { kid.dispose(); for (const x of own) { if (x.isMaterial && x.map) x.map.dispose(); x.dispose(); } } };
}

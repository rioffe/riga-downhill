// Pure simulation, no rendering or DOM; also run headless by test/sim.mjs
const G = 9.81, PATH_HALF = 4.4, WALL = 33, STEP = 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (v, t, r) => v < t ? Math.min(t, v + r) : Math.max(t, v - r);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}

const WHEELBASE = {
  short:  { L: 0.95, rate: 9.0, wobble: 1.6 },
  medium: { L: 1.15, rate: 7.5, wobble: 1.0 },
  long:   { L: 1.40, rate: 6.0, wobble: 0.5 },
};
const BEARINGS = {
  small:  { r: 0.070, roll: 0.024, mu: 0.72 },
  medium: { r: 0.090, roll: 0.017, mu: 0.64 },
  large:  { r: 0.115, roll: 0.011, mu: 0.56 },
};
const BALLAST = {
  light:   { drag: 0.0052, steer: 1.10, push: 1.15 },
  sandbag: { drag: 0.0044, steer: 1.00, push: 1.00 },
  brick:   { drag: 0.0037, steer: 0.85, push: 0.80 },
};
const HILLS = [
  { id: 'arkadijas', name: 'Arkādijas parks', seed: 27, length: 760, grade: 0.11, curv: 1.35, pines: 0.12, density: 0.55 },
  { id: 'meza', name: 'Mežaparks', seed: 11, length: 1100, grade: 0.095, curv: 0.95, pines: 0.75, density: 0.7 },
  { id: 'bastejkalns', name: 'Bastejkalns', seed: 2376, length: 480, grade: 0.15, curv: 1.9, pines: 0.08, density: 0.5 },
];

// The same build choices on a sled: its length, its runners (steel edges, round tube, waxed), and what is tied under the seat. There is no axle to turn:
// it goes where you lean and where a heel digs in, so it answers later, turns wider, slides further and loses a little speed to every correction.
const SLED = {
  short:  { rate: 6.2, turn: 0.52, wobble: 0.55 },
  medium: { rate: 5.2, turn: 0.52, wobble: 0.35 },
  long:   { rate: 4.4, turn: 0.54, wobble: 0.18 },
};
const RUNNERS = {
  small:  { roll: 0.025, mu: 0.62 },
  medium: { roll: 0.018, mu: 0.55 },
  large:  { roll: 0.012, mu: 0.48 },
};
function sledStats(cfg) {
  const wb = SLED[cfg.wb], rn = RUNNERS[cfg.br], bl = BALLAST[cfg.bl], w = wb.rate * bl.steer;
  return { sled: true, L: WHEELBASE[cfg.wb].L, wheelR: 0.09, mu: rn.mu, roll: rn.roll, drag: bl.drag, maxSteer: 0.42, turn: wb.turn,
    steerK: w * w, steerC: 2 * 0.85 * w, wobble: wb.wobble, push: bl.push, off: 0.105, heel: 0.9, brake: 3.6 };
}

// The bicycle (24-inch wheels, one gear, back-pedal brake) and the wooden cross-country skis. Nobody pushes: `power` is what the rider's own legs give, W per kg,
// `force` the most they can shove with, m/s², `vtop` the speed at which the legs can't go any faster, and `lungs` how many seconds of that there are in one breath.
const GEARS = { // the sprocket at the back: a big one climbs, a small one runs
  short:  { force: 3.2, vtop: 10.6, wobble: 1.0 },
  medium: { force: 2.5, vtop: 11.6, wobble: 0.8 },
  long:   { force: 1.9, vtop: 12.8, wobble: 0.6 },
};
const TYRES = { // how hard they are pumped
  small:  { roll: 0.0105, mu: 0.84, off: 0.040 },
  medium: { roll: 0.0090, mu: 0.76, off: 0.050 },
  large:  { roll: 0.0076, mu: 0.67, off: 0.064 },
};
const FITTINGS = { // mudguards off, as it came from the shop, or a rack with a full bag
  light:   { power: 1.05, drag: 0.0052, steer: 1.12, wobble: 1.5 },
  sandbag: { power: 1.00, drag: 0.0050, steer: 1.00, wobble: 1.0 },
  brick:   { power: 0.95, drag: 0.0046, steer: 0.88, wobble: 0.5 },
};
function bikeStats(cfg) {
  const g = GEARS[cfg.wb], t = TYRES[cfg.br], f = FITTINGS[cfg.bl], w = 9 * f.steer;
  return { ride: 'bike', L: 1.0, wheelR: 0.2915, mu: t.mu, roll: t.roll, drag: f.drag, maxSteer: 0.5, turn: 1, steerK: w * w, steerC: 2 * 0.85 * w, wobble: g.wobble * f.wobble * 0.4, push: 1, off: t.off, heel: 0, brake: 4.4,
    power: 3.7 * f.power, force: g.force, vtop: g.vtop, lungs: 15, wide: 0.3, apart: 0.85 };
}
const SKIS = {
  short:  { rate: 6.4, turn: 0.80, roll: 0.0340, wobble: 0.4 },
  medium: { rate: 5.6, turn: 0.70, roll: 0.0310, wobble: 0.25 },
  long:   { rate: 4.8, turn: 0.62, roll: 0.0285, wobble: 0.12 },
};
const WAX = { // kick: how well the ski holds the snow when you push off uphill
  small:  { kick: 1.0, roll: 0.0035, mu: 0.62 },
  medium: { kick: 0.85, roll: 0, mu: 0.56 },
  large:  { kick: 0.66, roll: -0.0045, mu: 0.50 },
};
const BINDINGS = {
  light:   { force: 1.12, power: 0.985, steer: 0.86 },
  sandbag: { force: 1.00, power: 1.00, steer: 1.00 },
  brick:   { force: 0.90, power: 1.01, steer: 1.14 },
};
function skiStats(cfg) {
  const k = SKIS[cfg.wb], x = WAX[cfg.br], b = BINDINGS[cfg.bl], w = k.rate * b.steer;
  return { ride: 'ski', L: 1.1, wheelR: 0.05, mu: x.mu, roll: k.roll + x.roll, drag: 0.0062, maxSteer: 0.5, turn: k.turn, steerK: w * w, steerC: 2 * 0.9 * w, wobble: k.wobble, push: 1, off: 0.06, heel: 0.25, brake: 3.0,
    power: 5.0 * b.power, force: 2.4 * b.force, vtop: 10.5, lungs: 16, kick: x.kick, wide: 0.34, apart: 0.95 };
}

function kartStats(cfg) {
  if (cfg.ride === 'bike') return bikeStats(cfg);
  if (cfg.ride === 'ski') return skiStats(cfg);
  if (cfg.sled) return sledStats(cfg);
  const wb = WHEELBASE[cfg.wb], br = BEARINGS[cfg.br], bl = BALLAST[cfg.bl];
  const w = wb.rate * bl.steer;
  return { L: wb.L, wheelR: br.r, mu: br.mu, roll: br.roll, drag: bl.drag, maxSteer: 0.42, turn: 1,
    steerK: w * w, steerC: 2 * 0.75 * w, wobble: wb.wobble, push: bl.push, off: 0.085, heel: 0, brake: 4.2 }; // off: what grass (or deep snow) adds to roll; heel: what steering with a foot costs, m/s²
}

/** How the ground falls where nobody races downhill: on the whole, and in its waves. */
const COURSE = { bike: { mean: 0.020, big: 0.050, small: 0.018 }, ski: { mean: 0.010, big: 0.044, small: 0.016 } };

function profile(d, s) {
  const a = Math.abs(d);
  if (a <= PATH_HALF) return 0.04 * (1 - (a / PATH_HALF) ** 2);
  const e = a - PATH_HALF;
  let y = 0.010 * e * e + (a > 24 ? 0.12 * Math.pow(a - 24, 1.5) : 0);
  y += (vnoise(s * 0.05, d * 0.12) - 0.5) * 1.2 * Math.min(1, e / 8);
  return y;
}

function buildTrack(hill) {
  const rnd = mulberry32(hill.seed * 7919 + 1);
  const pre = 24, post = 100, len = hill.length;
  const N = Math.ceil((pre + len + post) / STEP) + 1;
  const A = () => new Float64Array(N);
  const px = A(), pz = A(), tx = A(), tz = A(), sx = A(), sz = A(), H = A(), K = A();
  const ph = [0, 0, 0, 0, 0].map(() => rnd() * Math.PI * 2);
  // on a bike or on skis the same park is crossed the long way round, up as well as down; `course` says how much of each
  const C = hill.course && COURSE[hill.course], gMain = C ? sc => (C.mean + C.big * Math.sin(sc / 41 + ph[3]) + C.small * Math.sin(sc / 17 + ph[4])) * Math.min(1, (len - sc) / 30 + .15) : sc => Math.max(0.03, hill.grade * (1 + 0.45 * Math.sin(sc / 80 + ph[3]) + 0.22 * Math.sin(sc / 27 + ph[4])));
  let x = 0, z = 0, th = 0, h = 0;
  for (let i = 0; i < N; i++) {
    const sc = i * STEP - pre;
    let k = 0;
    if (sc > 15 && sc < len - 20) {
      k = hill.curv * (0.016 * Math.sin(sc / 62 + ph[0]) + 0.011 * Math.sin(sc / 29 + ph[1]) + 0.006 * Math.sin(sc / 13 + ph[2]));
      k *= Math.min(1, (sc - 15) / 40) * Math.min(1, (len - 20 - sc) / 40);
      k = clamp(k, -1 / 22, 1 / 22);
    }
    let g;
    if (sc < 0) g = C ? 0.004 : 0.03;
    else if (sc < 20) g = lerp(C ? 0.004 : 0.03, gMain(20), sc / 20);
    else if (sc < len) g = gMain(sc);
    else g = lerp(gMain(len), C ? -0.03 : -0.07, clamp((sc - len) / 40, 0, 1));
    const tm = th + k * STEP / 2;
    px[i] = x; pz[i] = z; H[i] = h; K[i] = k;
    tx[i] = Math.sin(tm); tz[i] = Math.cos(tm); sx[i] = tz[i]; sz[i] = -tx[i]; // side = left of travel
    th += k * STEP; x += Math.sin(th) * STEP; z += Math.cos(th) * STEP; h -= g * STEP;
  }
  const T = { N, px, pz, tx, tz, sx, sz, H, K, pre, len, finishS: pre + len, total: (N - 1) * STEP, climb: 0, steep: 0 };
  for (let i = pre / STEP; i < (pre + len) / STEP; i++) { T.climb += Math.max(0, H[i + 1] - H[i]); T.steep = Math.max(T.steep, (H[i + 1] - H[i]) / STEP); }
  T.sample = function (x, z, hint, out) {
    hint = clamp(hint | 0, 0, N - 1);
    let lo = Math.max(0, hint - 10), hi = Math.min(N - 1, hint + 10), best = hint, bd = Infinity;
    for (let it = 0; it < 10; it++) {
      for (let i = lo; i <= hi; i++) { const dx = x - px[i], dz = z - pz[i], d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = i; } }
      if (best === lo && lo > 0) { hi = lo - 1; lo = Math.max(0, lo - 20); }
      else if (best === hi && hi < N - 1) { lo = hi + 1; hi = Math.min(N - 1, hi + 20); }
      else break;
    }
    const i = best, dx = x - px[i], dz = z - pz[i];
    const u = dx * tx[i] + dz * tz[i], d = dx * sx[i] + dz * sz[i];
    const s = clamp(i * STEP + u, 0, T.total);
    const f = s / STEP, i0 = Math.min(N - 2, Math.floor(f)), t = f - i0;
    out.i = i; out.s = s; out.d = d; out.h = H[i0] + (H[i0 + 1] - H[i0]) * t + profile(d, s);
    return out;
  };
  const tmp = { i: 0, s: 0, d: 0, h: 0 };
  T.heightAt = (x, z, hint) => T.sample(x, z, hint, tmp).h;
  T.nearest = function (x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < N; i += 3) { const dx = x - px[i], dz = z - pz[i], d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = i; } }
    return best;
  };
  T.headingAt = i => Math.atan2(tx[i], tz[i]);
  return T;
}

// Trunks, both as drawn (foliage.js) and as hit: height and girth of each kind, and the radius at a fraction t of the height. The lowest ring stands
// on the foot, the next one RING up, and the trunk is straight between them.
const TRUNK = { birch: { tall: 11.5, r: 0.15 }, linden: { tall: 10.5, r: 0.24 }, pine: { tall: 15, r: 0.22 }, spruce: { tall: 14, r: 0.2 } }, RING = 1 / 12, SUNK = 0.12, SIZE = 0.95;
const trunkAt = (kind, t) => TRUNK[kind].r * (1.02 - t) * (1 + 0.9 * Math.exp(-t * 34));
/** Radius of a tree's trunk where it comes out of the ground; the foot is SUNK below it. */
const trunkFoot = (kind, sc) => SIZE * sc * lerp(trunkAt(kind, 0), trunkAt(kind, RING), SUNK / (SIZE * sc * TRUNK[kind].tall * RING));

function placeScenery(T, hill) {
  const rnd = mulberry32(hill.seed * 104729 + 7);
  const trees = [], props = [], bushes = [], tmp = { i: 0, s: 0, d: 0, h: 0 };
  const place = (i, d, along) => {
    const x = T.px[i] + T.sx[i] * d + T.tx[i] * along, z = T.pz[i] + T.sz[i] * d + T.tz[i] * along;
    T.sample(x, z, T.nearest(x, z), tmp);
    return { x, z, y: tmp.h, i: tmp.i, d: tmp.d };
  };
  const insideOk = (i, d, f) => { const k = T.K[i]; return !(k * d > 0 && Math.abs(d) > f / Math.abs(k)); };
  for (let i = 2; i < T.N - 2; i += 2) {
    for (const side of [-1, 1]) {
      const n = rnd() < hill.density ? 2 : 1;
      for (let c = 0; c < n; c++) {
        const d = side * (PATH_HALF + 1.4 + Math.pow(rnd(), 1.5) * 32);
        if (!insideOk(i, d, 0.7)) continue;
        const p = place(i, d, (rnd() - 0.5) * STEP * 2);
        if (Math.abs(p.d) < PATH_HALF + 1.1) continue;
        const pine = rnd() < hill.pines;
        const sc = 0.75 + rnd() * 0.6, kind = pine ? (hash2(p.x, 5) < .3 && Math.abs(p.d) > PATH_HALF + 4.5 ? 'spruce' : 'pine') : hash2(p.x, 6) < .62 ? 'birch' : 'linden';
        trees.push({ ...p, kind, sc, rot: rnd() * 6.283, r: trunkFoot(kind, sc) });
      }
      if (rnd() < 0.7) {
        const d = side * (PATH_HALF + 2.5 + rnd() * 30);
        if (insideOk(i, d, 0.7)) { const p = place(i, d, 0); if (Math.abs(p.d) > PATH_HALF + 1.5) bushes.push({ ...p, sc: 0.6 + rnd() * 1.2 }); }
      }
    }
  }
  for (let s = T.pre + 30; s < T.finishS - 15; s += 26 + rnd() * 22) {
    const i = Math.round(s / STEP), side = rnd() < 0.5 ? -1 : 1;
    if (rnd() < 0.55) props.push({ type: 'lamp', ...place(i, side * (PATH_HALF + 0.7), 0), r: 0.17, side, th: T.headingAt(i) });
    else props.push({ type: 'bench', ...place(i, side * (PATH_HALF + 1.4), 0), r: 0.32, side, th: T.headingAt(i) });
  }
  // what a kart can hit, all of it round: a bench is three in a row along the path, with the urn beyond its end
  const obstacles = [...trees, ...props.flatMap(p => p.type === 'bench' ? [[-0.56, p.r], [0, p.r], [0.56, p.r], [1.5, 0.24]].map(([a, r]) => ({ x: p.x + Math.sin(p.th) * a, z: p.z + Math.cos(p.th) * a, r })) : [p])];
  const buckets = new Map(); // by place, not by distance along the track: where two stretches run close, a kart can meet the other's trees
  for (const o of obstacles) { const b = bucket(Math.floor(o.x / CELL), Math.floor(o.z / CELL)); if (!buckets.has(b)) buckets.set(b, []); buckets.get(b).push(o); }
  return { trees, props, bushes, obstacles, buckets };
}

/** Where the four karts start: two rows, each kart in a lane of its own so that nobody is behind another's friend. The last is the player's. */
const startGrid = T => [[T.pre - 3, 1.1], [T.pre - 3, -3.3], [T.pre - 7.5, 3.3], [T.pre - 7.5, -1.1]];

function makeRacer(cfg, T, s, d, extra) {
  const i = Math.round(s / STEP);
  const k = {
    cfg, st: kartStats(cfg), x: T.px[i] + T.sx[i] * d, z: T.pz[i] + T.sz[i] * d, th: T.headingAt(i),
    vx: 0, vz: 0, vf: 0, del: 0, delv: 0, rope: 0, idx: i, s, d, speed: 0, slide: 0, grass: false, brake: false,
    finished: false, time: 0, wob: Math.random() * 10, lane: d, laneTarget: d, laneT: 1, skill: 1, isPlayer: false,
    dragMul: 1, go: 0, effort: 0, breath: 1, turnover: Math.random() * 6, still: 0, hit: 0, spin: 0, walls: 0, crashes: 0, ai: true,
  };
  return Object.assign(k, extra || {});
}

function pushKart(k, dv) {
  const fx = Math.sin(k.th), fz = Math.cos(k.th);
  k.vx += fx * dv; k.vz += fz * dv;
}

const CELL = 4, bucket = (u, v) => u * 65536 + v;
/** A kart's outline from above: all within `r` of a line along its middle, from `back` to `front`. That takes in the wheels, the nose and the tail. */
const outline = (L, r = 0.45) => ({ r, front: L / 2 - 0.12, back: 0.14 - L / 2 });
/** How far the bars (or the skis) can be turned: on a bike and on skis no further than leaning over can hold. */
const steerMax = (st, spd) => st.power ? Math.min(st.maxSteer, Math.atan(st.mu * G * 0.93 * st.L / st.turn / Math.max(1, spd * spd))) : st.maxSteer;
/** The rider's own legs: speeds k up while k.go, for as long as there is breath, and moves the feet. slope: m/s², what the hill does to them. */
function ownPower(k, vf, slope, dt) {
  const st = k.st; k.effort = approach(k.effort, k.finished || k.brake ? 0 : clamp(k.go, 0, 1), dt * 4);
  const tired = 0.52 + 0.48 * clamp(k.breath / 0.22, 0, 1), spin = clamp((st.vtop - vf) / (st.vtop * 0.22), 0, 1), up = clamp(-slope / (0.05 * G), 0, 1), hold = st.kick ? 1 - (1 - st.kick) * up : 1;
  k.breath = clamp(k.breath + (k.effort > 0.1 ? -k.effort * spin / st.lungs : 1 / 7) * dt, 0, 1);
  if (st.ride === 'bike') { const w = Math.max(vf, 0) / (st.wheelR * (2.1 + st.vtop / 13)); if (k.effort > 0.05 && !k.brake) k.turnover += Math.max(w, k.effort * 1.5) * dt * Math.min(1, k.effort * 2); }
  else k.turnover += dt * (k.effort > 0.05 ? 3.6 + clamp(vf, 0, 9) * 0.32 + up : 0);
  const beat = st.ride === 'bike' ? 1 : 0.45 + 0.55 * Math.PI / 2 * Math.abs(Math.sin(k.turnover)); // a skier goes from one push-off to the next
  return Math.min(st.force, st.power / Math.max(vf, 0.8)) * k.effort * tired * spin * hold * beat * (k.ai ? k.skill / k.dragMul : 1);
}
const _S = { i: 0, s: 0, d: 0, h: 0 };
function stepKart(k, dt, T, scen, raceTime) {
  const st = k.st;
  // rope -> front axle (spring-damper; the rope is never perfectly tight)
  const spd = Math.hypot(k.vx, k.vz);
  k.wob += dt * (5 + spd * 0.8);
  const wobble = Math.sin(k.wob) * Math.sin(k.wob * 0.37 + 1) * st.wobble * 0.02 * Math.min(1.5, (spd / 12) ** 2);
  const target = steerMax(st, spd) * Math.sign(k.rope) * k.rope * k.rope + wobble;
  k.delv += ((target - k.del) * st.steerK - k.delv * st.steerC) * dt;
  k.del = clamp(k.del + k.delv * dt, -0.5, 0.5);

  const fx = Math.sin(k.th), fz = Math.cos(k.th), rx = -fz, rz = fx;
  let vf = k.vx * fx + k.vz * fz, vl = k.vx * rx + k.vz * rz;
  T.sample(k.x, k.z, k.idx, _S);
  k.idx = _S.i; k.s = _S.s; k.d = _S.d;
  const d0 = _S.d;
  const grass = Math.abs(d0) > PATH_HALF;
  const hF = T.heightAt(k.x + fx * 0.6, k.z + fz * 0.6, k.idx), hB = T.heightAt(k.x - fx * 0.6, k.z - fz * 0.6, k.idx);
  const hR = T.heightAt(k.x + rx * 0.6, k.z + rz * 0.6, k.idx), hL = T.heightAt(k.x - rx * 0.6, k.z - rz * 0.6, k.idx);
  const aF = -G * (hF - hB) / 1.2, aL = -G * (hR - hL) / 1.2;
  if (st.power) vf += ownPower(k, vf, aF, dt) * dt;
  const roll = (st.roll + (grass ? st.off : 0)) * G;
  const brake = (k.brake || k.finished) ? st.brake : 0, heel = st.heel * k.rope * k.rope;
  vf += (aF - st.drag * k.dragMul * vf * Math.abs(vf)) * dt;
  const res = (roll + brake + (Math.abs(vf) > 1.5 ? heel : 0)) * dt;
  vf = Math.abs(vf) <= res ? 0 : vf - Math.sign(vf) * res;
  vl += aL * dt;
  const grip = st.mu * (grass ? 0.75 : 1) * G * dt;
  if (Math.abs(vl) <= grip) { vl = 0; k.slide = 0; }
  else { k.slide = (Math.abs(vl) - grip) / dt / G; vl -= Math.sign(vl) * grip; vf -= Math.sign(vf) * Math.min(Math.abs(vf), grip * 0.25); }
  k.vx = fx * vf + rx * vl; k.vz = fz * vf + rz * vl;
  k.th -= vf * Math.tan(k.del) / st.L * st.turn * dt;
  if ((st.sled || st.ride) && spd < 3) k.th -= k.rope * 0.7 * (1 - spd / 3) * dt; // hardly moving, a foot on the snow turns it round
  k.x += k.vx * dt; k.z += k.vz * dt;
  k.vf = vf; k.grass = grass; k.spin += vf * dt / st.wheelR;

  // hedges / steep banks at the edge of the park
  if (Math.abs(d0) > WALL) {
    const i = k.idx, sgn = Math.sign(d0), over = Math.abs(d0) - WALL;
    k.x -= T.sx[i] * sgn * over; k.z -= T.sz[i] * sgn * over;
    const vn = (k.vx * T.sx[i] + k.vz * T.sz[i]) * sgn;
    if (vn > 0) { k.vx -= T.sx[i] * sgn * vn * 1.3; k.vz -= T.sz[i] * sgn * vn * 1.3; k.walls++; }
  }
  // end of the run-out: hay bales
  if (k.s > T.total - 6) {
    const i = Math.min(T.N - 1, k.idx), vt = k.vx * T.tx[i] + k.vz * T.tz[i];
    if (vt > 0) { k.vx -= T.tx[i] * vt; k.vz -= T.tz[i] * vt; }
  }
  // trees, lamp posts, benches
  const bu = Math.floor(k.x / CELL), bv = Math.floor(k.z / CELL), hx = Math.sin(k.th), hz = Math.cos(k.th), O = outline(st.L, st.wide);
  for (let u = bu - 1; u <= bu + 1; u++) for (let v = bv - 1; v <= bv + 1; v++) {
    const list = scen.buckets.get(bucket(u, v)); if (!list) continue;
    for (const o of list) {
      const off = clamp((o.x - k.x) * hx + (o.z - k.z) * hz, O.back, O.front), cx = k.x + hx * off, cz = k.z + hz * off;
      const dx = cx - o.x, dz = cz - o.z, rr = o.r + O.r, d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || d2 < 1e-6) continue;
      const dd = Math.sqrt(d2), nx = dx / dd, nz = dz / dd;
      k.x += nx * (rr - dd); k.z += nz * (rr - dd);
      const vn = k.vx * nx + k.vz * nz;
      if (vn < 0 && vn > -0.25) { k.vx -= vn * nx; k.vz -= vn * nz; } // only leaning on it: slide along
      else if (vn < 0) {
        k.vx -= 1.35 * vn * nx; k.vz -= 1.35 * vn * nz;
        k.vx *= 0.8; k.vz *= 0.8;
        k.delv += (Math.random() - 0.5) * 8;
        k.hit = Math.max(k.hit, -vn); k.crashes++;
      }
    }
  }
  k.speed = Math.hypot(k.vx, k.vz);
  if (!k.finished && k.s >= T.finishS) { k.finished = true; k.time = raceTime; }
}

function collideKarts(rs) {
  for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
    const A = rs[a], B = rs[b], dx = B.x - A.x, dz = B.z - A.z, d2 = dx * dx + dz * dz, R = ((A.st.apart || 1.15) + (B.st.apart || 1.15)) / 2;
    if (d2 >= R * R || d2 < 1e-6) continue;
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = (R - d) / 2;
    A.x -= nx * push; A.z -= nz * push; B.x += nx * push; B.z += nz * push;
    const rel = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
    if (rel < 0) {
      const j = -rel * 0.65;
      A.vx -= nx * j; A.vz -= nz * j; B.vx += nx * j; B.vz += nz * j;
      A.hit = Math.max(A.hit, -rel * 0.6); B.hit = Math.max(B.hit, -rel * 0.6);
      A.delv += (Math.random() - 0.5) * 4; B.delv += (Math.random() - 0.5) * 4;
    }
  }
}

/** How far a kart could roll (up to 2.5 m) if it pointed along th before it touched something; back: rolling backwards. */
function room(k, th, scen, back) {
  const hx = Math.sin(th), hz = Math.cos(th), O = outline(k.st.L, k.st.wide), nose = back ? -O.back : O.front, sg = back ? -1 : 1; let free = 2.5;
  const bu = Math.floor(k.x / CELL), bv = Math.floor(k.z / CELL);
  for (let u = bu - 1; u <= bu + 1; u++) for (let v = bv - 1; v <= bv + 1; v++) for (const o of scen.buckets.get(bucket(u, v)) || []) {
    const dx = o.x - k.x, dz = o.z - k.z, on = (dx * hx + dz * hz) * sg, off = dx * hz - dz * hx, rr = o.r + O.r + 0.04;
    if (on > 0 && Math.abs(off) < rr) free = Math.min(free, on - nose - Math.sqrt(rr * rr - off * off));
  }
  return free;
}

// AI: pure pursuit on a wandering lane, braking with its feet before tight bends
function aiControl(k, dt, T, racers, scen) {
  const st = k.st, spd = k.speed;
  const fx = Math.sin(k.th), fz = Math.cos(k.th), rx = -fz, rz = fx;
  k.laneT -= dt;
  if (k.laneT < 0) { k.laneT = 2 + Math.random() * 3; k.laneTarget = (Math.random() - 0.5) * 4.6; }
  // prefer the inside of upcoming bends
  const ia = Math.min(T.N - 1, k.idx + 8);
  const inside = clamp(T.K[ia] * 90, -1.8, 1.8);
  if (k.s > T.pre + 32) k.lane = approach(k.lane, clamp(k.laneTarget * 0.6 + inside, -3, 3), dt * 1.2); // straight on until past the friends who push
  for (const o of racers) {
    if (o === k) continue;
    const ox = o.x - k.x, oz = o.z - k.z, ahead = ox * fx + oz * fz, side = ox * rx + oz * rz;
    if (ahead > 0 && ahead < 7 && Math.abs(side) < 1.8) k.lane = clamp(k.lane + (side > 0 ? 1 : -1) * dt * 2.5, -3.4, 3.4);
  }
  const ld = clamp(5 + spd * 0.7, 5, 18);
  const j = Math.min(T.N - 1, k.idx + Math.round(ld / STEP));
  const tx = T.px[j] + T.sx[j] * k.lane, tz = T.pz[j] + T.sz[j] * k.lane;
  const dx = tx - k.x, dz = tz - k.z, dist = Math.max(1, Math.hypot(dx, dz));
  const alpha = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
  const want = Math.atan(2 * st.L * Math.sin(alpha) / dist / st.turn);
  const r = clamp(want / steerMax(st, spd), -1, 1);
  k.rope = approach(k.rope, Math.sign(r) * Math.sqrt(Math.abs(r)), dt * 3.5);
  let kmax = 1e-4;
  for (let m = 0; m < 22; m++) kmax = Math.max(kmax, Math.abs(T.K[Math.min(T.N - 1, k.idx + m)]));
  const safe = Math.sqrt(st.mu * G * 0.8 / kmax) * k.skill;
  k.brake = !k.finished && spd > safe + 0.6;
  // stranded against a tree or across the path: back off if the nose is blocked, turn towards the nearest gap that leads to the path, and scoot with the feet
  const freed = spd > 2.2 && !k.grass;
  k.still = k.finished || k.s < T.pre + 16 || (k.still > 1 ? freed : spd > 0.6) ? 0 : k.still + dt;
  if (k.still > 1) {
    let turn = alpha, best = 1e9;
    for (let n = -12; n <= 12; n++) {
      const a = alpha + n * 0.25, w = Math.atan2(Math.sin(a), Math.cos(a)), cost = Math.abs(n) * 0.25 + Math.abs(w) * 0.4 + (2.5 - Math.max(0, room(k, k.th - w, scen))) * 2;
      if (cost < best) { best = cost; turn = w; }
    }
    const ahead = room(k, k.th, scen), back = ahead < 0.5 && Math.abs(turn) > 0.15 && room(k, k.th, scen, true) > 0.1;
    k.th -= clamp(turn, -1, 1) * 1.6 * dt; k.brake = false; k.rope = approach(k.rope, 0, dt * 6);
    if (spd < 2.4 && (back || Math.abs(turn) < 0.6)) pushKart(k, (back ? -4.5 : 3.5) * dt);
  }
  if (st.power) { // hard up the climbs, a rest on the way down, and all there is left for the finish
    const i = Math.min(T.N - 3, k.idx + 2), down = (T.H[k.idx] - T.H[i + 2]) / ((i + 2 - k.idx) * STEP), left = T.finishS - k.s;
    if (k.breath < 0.1) k.rest = true; else if (k.breath > (down < -0.015 ? 0.35 : 0.6)) k.rest = false;
    k.go = !k.brake && (left < 70 || !(k.rest || (down > 0.045 && spd > st.vtop * 0.72 && k.breath < 0.95))) ? 1 : 0; return;
  }
  // a friend runs alongside and pushes at the start
  if (k.s < T.pre + 16 && spd < 5.6 * k.skill * st.push) pushKart(k, 4.2 * st.push * dt);
}

export {
  G, PATH_HALF, WALL, STEP, clamp, lerp, approach, mulberry32, hash2, vnoise, WHEELBASE, BEARINGS, BALLAST, SLED, RUNNERS, GEARS, TYRES, FITTINGS, SKIS, WAX, BINDINGS, COURSE, HILLS, kartStats, profile, buildTrack, placeScenery, startGrid, makeRacer, pushKart, stepKart, collideKarts, aiControl, TRUNK, RING, SUNK, SIZE, trunkAt, outline,
};
